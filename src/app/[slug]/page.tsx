import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { cache } from "react"
import { connectDB } from "@/lib/mongodb"
import { Lighthouse } from "@/models/Lighthouse"
import { LighthouseDisplay } from "@/components/lighthouse/LighthouseDisplay"
import { LighthouseStatus } from "@/components/lighthouse/LighthouseStatus"
import { LighthouseTitle } from "@/components/lighthouse/LighthouseTitle"
import { LightButton } from "@/components/lighthouse/LightButton"
import { InfoButton } from "@/components/lighthouse/InfoButton"
import { HistoryButton } from "@/components/lighthouse/HistoryButton"
import { SaveButton } from "@/components/lighthouse/SaveButton"
import { ShareButton } from "@/components/lighthouse/ShareButton"
import { DeleteButton } from "@/components/lighthouse/DeleteButton"
import { InstallButton } from "@/components/shared/InstallButton"
import { LighthouseStateProvider } from "@/context/LighthouseStateContext"

export const revalidate = false

interface PageProps {
  params: Promise<{ slug: string }>
}

const getLighthouse = cache(async (slug: string) => {
  await connectDB()
  return Lighthouse.findOne({ slug })
})

export const generateMetadata = async ({ params }: PageProps): Promise<Metadata> => {
  const { slug } = await params
  const lighthouse = await getLighthouse(slug)
  if (!lighthouse) return { title: "Farol não encontrado — Nosso Farol" }
  return {
    title: `${lighthouse.name} — Nosso Farol`,
    description: "Um sinal silencioso de que alguém pensou em você.",
    openGraph: {
      title: lighthouse.name,
      description: "Um sinal silencioso de que alguém pensou em você.",
      images: [{ url: "/og-default.png", width: 1200, height: 630 }],
    },
  }
}

const LighthousePage = async ({ params }: PageProps) => {
  const { slug } = await params

  const lighthouse = await getLighthouse(slug)
  if (!lighthouse) notFound()

  const litAt = lighthouse.litAt?.toISOString() ?? null

  return (
    <main className="flex flex-col">
      <LighthouseStateProvider litAt={litAt}>
        <div className="min-h-screen flex flex-col">
          <header className="flex items-center justify-center px-6 pt-10 pb-2">
            <LighthouseTitle name={lighthouse.name} />
          </header>

          <section className="flex-1 flex items-center justify-center px-4">
            <LighthouseDisplay />
          </section>

          <footer className="flex flex-col items-center gap-2 text-center px-4 sm:flex-row sm:justify-between sm:text-left sm:px-6 py-4">
            <LighthouseStatus />
            <div className="flex items-center gap-0.5 flex-shrink-0 sm:ml-2">
              <InfoButton name={lighthouse.name} description={lighthouse.description ?? null} />
              <LightButton slug={slug} />
              <HistoryButton slug={slug} startDate={lighthouse.createdAt.toISOString()} lighthouseId={lighthouse._id.toString()} />
              <SaveButton slug={slug} name={lighthouse.name} />
              <ShareButton name={lighthouse.name} />
              <DeleteButton slug={slug} />
            </div>
          </footer>
        </div>

        <div className="text-center px-6 py-3 bg-base-200">
          <Link href="/" className="text-xs text-base-content/30 hover:text-base-content/60 transition-colors">
            O que é o Nosso Farol?
          </Link>
        </div>
      </LighthouseStateProvider>
    </main>
  )
}

export default LighthousePage
