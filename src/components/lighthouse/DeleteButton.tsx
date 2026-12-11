"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { LuTrash2 } from "react-icons/lu"
import { useSavedLighthouses } from "@/hooks/useSavedLighthouses"

interface DeleteButtonProps {
  slug: string
}

type State = "idle" | "loading" | "error" | "rate-limited" | "generic-error"

export const DeleteButton = ({ slug }: DeleteButtonProps) => {
  const router = useRouter()
  const { remove } = useSavedLighthouses()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [password, setPassword] = useState("")
  const [confirmSlug, setConfirmSlug] = useState("")
  const [state, setState] = useState<State>("idle")

  const confirmed = confirmSlug.trim().toLowerCase() === slug

  const handleOpen = () => {
    setPassword("")
    setConfirmSlug("")
    setState("idle")
    dialogRef.current?.showModal()
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!confirmed) return
    setState("loading")

    const res = await fetch(`/api/lighthouses/${slug}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, confirmSlug }),
    })

    if (res.ok || res.status === 404) {
      remove(slug)
      dialogRef.current?.close()
      router.replace("/")
    } else if (res.status === 401) {
      setState("error")
    } else if (res.status === 429) {
      setState("rate-limited")
    } else {
      setState("generic-error")
    }
  }

  return (
    <>
      <button
        className="btn btn-ghost btn-circle tooltip tooltip-top"
        data-tip="Excluir farol"
        onClick={handleOpen}
        aria-label="Excluir farol"
      >
        <LuTrash2 size={20} />
      </button>

      <dialog ref={dialogRef} className="modal">
        <div className="modal-box">
          <h3 className="font-bold text-lg mb-2">Excluir o farol</h3>
          <p className="text-sm opacity-70 mb-4">
            O farol e todo o histórico serão excluídos para sempre. Não dá para desfazer.
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              type="password"
              placeholder="Senha"
              className="input input-bordered w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
            <label className="flex flex-col gap-1">
              <span className="text-sm">
                Para confirmar, digite <strong>{slug}</strong>
              </span>
              <input
                type="text"
                placeholder={slug}
                className="input input-bordered w-full"
                value={confirmSlug}
                onChange={(e) => setConfirmSlug(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                required
              />
            </label>
            {state === "error" && <p className="text-error text-sm">Senha incorreta.</p>}
            {state === "rate-limited" && (
              <p className="text-error text-sm">Muitas tentativas. Tente novamente em breve.</p>
            )}
            {state === "generic-error" && (
              <p className="text-error text-sm">Erro ao excluir. Tente novamente.</p>
            )}
            <div className="modal-action">
              <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.close()}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-error" disabled={!confirmed || state === "loading"}>
                {state === "loading" ? <span className="loading loading-spinner loading-sm" /> : "Excluir"}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>fechar</button>
        </form>
      </dialog>
    </>
  )
}
