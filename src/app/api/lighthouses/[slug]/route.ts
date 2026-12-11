import { revalidatePath } from "next/cache"
import { connectDB } from "@/lib/mongodb"
import { signalByIpLimit, signalBySlugLimit } from "@/lib/ratelimit"
import { Lighthouse } from "@/models/Lighthouse"
import { Signal } from "@/models/Signal"
import bcrypt from "bcryptjs"
import { z } from "zod"

const schema = z.object({
  password: z.string().trim().min(4).max(128).regex(/\S/, "Senha não pode ser só espaços"),
  confirmSlug: z.string().trim().min(1).max(128),
})

export const DELETE = async (
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  try {
    const { slug } = await params
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "anonymous"

    // Shares the signal limits: both endpoints check the same password,
    // so a separate budget would double the brute-force attempts.
    const [byIp, bySlug] = await Promise.all([
      signalByIpLimit.limit(ip),
      signalBySlugLimit.limit(slug),
    ])

    if (!byIp.success || !bySlug.success) {
      const reset = Math.max(byIp.reset, bySlug.reset)
      return Response.json(
        { error: "Muitas tentativas. Tente novamente em breve." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(reset / 1000)) } }
      )
    }

    const body = await request.json()
    const result = schema.safeParse(body)

    if (!result.success) {
      return Response.json({ error: "Dados inválidos." }, { status: 400 })
    }

    const { password, confirmSlug } = result.data

    if (confirmSlug.toLowerCase() !== slug) {
      return Response.json({ error: "Confirmação não confere." }, { status: 400 })
    }

    await connectDB()

    const lighthouse = await Lighthouse.findOne({ slug }).select("+passwordHash")

    if (!lighthouse) {
      return Response.json({ error: "Farol não encontrado." }, { status: 404 })
    }

    const isValid = await bcrypt.compare(password, lighthouse.passwordHash)

    if (!isValid) {
      return Response.json({ error: "Senha incorreta." }, { status: 401 })
    }

    await Signal.deleteMany({ lighthouseId: lighthouse._id })
    await Lighthouse.deleteOne({ _id: lighthouse._id })

    revalidatePath(`/${slug}`)
    revalidatePath(`/api/lighthouses/${slug}/history`)

    return Response.json({ deleted: true })
  } catch (error) {
    console.error("[DELETE /api/lighthouses/[slug]]", error)
    return Response.json({ error: "Erro interno." }, { status: 500 })
  }
}
