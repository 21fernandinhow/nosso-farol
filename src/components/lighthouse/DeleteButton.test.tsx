import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { DeleteButton } from "./DeleteButton"

const replace = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}))

const STORAGE_KEY = "nosso-farol:lighthouses"

const openAndFill = async (password: string, confirmSlug: string) => {
  const user = userEvent.setup()
  render(<DeleteButton slug="para-ana" />)
  await user.click(screen.getByLabelText("Excluir farol"))
  await user.type(screen.getByPlaceholderText("Senha"), password)
  if (confirmSlug) await user.type(screen.getByPlaceholderText("para-ana"), confirmSlug)
  return user
}

describe("DeleteButton", () => {
  beforeEach(() => {
    global.fetch = vi.fn()
    replace.mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("mantém o botão Excluir desabilitado até o slug ser digitado certo", async () => {
    const user = await openAndFill("senha123", "para-an")
    const submit = screen.getByRole("button", { name: "Excluir" })

    expect(submit).toBeDisabled()

    await user.type(screen.getByPlaceholderText("para-ana"), "a")

    expect(submit).toBeEnabled()
  })

  it("exclui, remove dos salvos e volta para a home ao ter sucesso", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ slug: "para-ana", name: "Ana", savedAt: "2026-07-01T00:00:00.000Z" }])
    )
    vi.mocked(global.fetch).mockResolvedValue({ ok: true, status: 200, json: async () => ({}) } as Response)

    const user = await openAndFill("senha123", "para-ana")
    await user.click(screen.getByRole("button", { name: "Excluir" }))

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/lighthouses/para-ana",
      expect.objectContaining({
        method: "DELETE",
        body: JSON.stringify({ password: "senha123", confirmSlug: "para-ana" }),
      })
    )
    expect(replace).toHaveBeenCalledWith("/")
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([])
  })

  it("mostra senha incorreta em caso de 401", async () => {
    vi.mocked(global.fetch).mockResolvedValue({ ok: false, status: 401, json: async () => ({}) } as Response)

    const user = await openAndFill("errada1", "para-ana")
    await user.click(screen.getByRole("button", { name: "Excluir" }))

    expect(await screen.findByText("Senha incorreta.")).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })
})
