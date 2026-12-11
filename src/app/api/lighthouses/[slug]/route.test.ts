import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { connectDB } from "@/lib/mongodb"
import { signalByIpLimit, signalBySlugLimit } from "@/lib/ratelimit"
import { Lighthouse } from "@/models/Lighthouse"
import { Signal } from "@/models/Signal"
import { DELETE } from "./route"

vi.mock("@/lib/mongodb", () => ({ connectDB: vi.fn() }))
vi.mock("@/lib/ratelimit", () => ({
  signalByIpLimit: { limit: vi.fn() },
  signalBySlugLimit: { limit: vi.fn() },
}))
vi.mock("@/models/Lighthouse", () => ({
  Lighthouse: { findOne: vi.fn(), deleteOne: vi.fn() },
}))
vi.mock("@/models/Signal", () => ({
  Signal: { deleteMany: vi.fn() },
}))
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn() } }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const call = (body: unknown, slug = "para-ana") =>
  DELETE(
    new Request(`http://localhost/api/lighthouses/${slug}`, {
      method: "DELETE",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ slug }) }
  )

const lighthouse = { _id: "507f1f77bcf86cd799439011", passwordHash: "hash" }

const mockFindOne = (value: unknown) =>
  vi.mocked(Lighthouse.findOne).mockReturnValue({
    select: vi.fn().mockResolvedValue(value),
  } as never)

describe("DELETE /api/lighthouses/[slug]", () => {
  beforeEach(() => {
    vi.mocked(signalByIpLimit.limit).mockResolvedValue({ success: true, reset: 0 } as never)
    vi.mocked(signalBySlugLimit.limit).mockResolvedValue({ success: true, reset: 0 } as never)
    vi.mocked(connectDB).mockReset()
    vi.mocked(Lighthouse.findOne).mockReset()
    vi.mocked(Lighthouse.deleteOne).mockReset()
    vi.mocked(Signal.deleteMany).mockReset()
    vi.mocked(bcrypt.compare).mockReset()
    vi.mocked(revalidatePath).mockReset()
  })

  it("retorna 429 quando o limite é atingido", async () => {
    vi.mocked(signalByIpLimit.limit).mockResolvedValue({ success: false, reset: 1000 } as never)

    const res = await call({ password: "senha123", confirmSlug: "para-ana" })

    expect(res.status).toBe(429)
    expect(connectDB).not.toHaveBeenCalled()
  })

  it("retorna 400 quando a confirmação não é o slug", async () => {
    const res = await call({ password: "senha123", confirmSlug: "outro" })

    expect(res.status).toBe(400)
    expect(Lighthouse.findOne).not.toHaveBeenCalled()
  })

  it("retorna 400 quando falta a senha", async () => {
    const res = await call({ confirmSlug: "para-ana" })

    expect(res.status).toBe(400)
  })

  it("retorna 404 quando o farol não existe", async () => {
    mockFindOne(null)

    const res = await call({ password: "senha123", confirmSlug: "para-ana" })

    expect(res.status).toBe(404)
  })

  it("retorna 401 e não apaga nada com senha errada", async () => {
    mockFindOne(lighthouse)
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never)

    const res = await call({ password: "errada1", confirmSlug: "para-ana" })

    expect(res.status).toBe(401)
    expect(Lighthouse.deleteOne).not.toHaveBeenCalled()
    expect(Signal.deleteMany).not.toHaveBeenCalled()
  })

  it("apaga o farol e os sinais com senha e confirmação corretas", async () => {
    mockFindOne(lighthouse)
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never)

    const res = await call({ password: "senha123", confirmSlug: " Para-Ana " })

    expect(res.status).toBe(200)
    expect(Signal.deleteMany).toHaveBeenCalledWith({ lighthouseId: lighthouse._id })
    expect(Lighthouse.deleteOne).toHaveBeenCalledWith({ _id: lighthouse._id })
    expect(revalidatePath).toHaveBeenCalledWith("/para-ana")
  })
})
