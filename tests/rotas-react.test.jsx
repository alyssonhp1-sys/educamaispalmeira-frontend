import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import App from "../src/App.jsx";

function resposta(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: vi.fn().mockResolvedValue(body),
  };
}

function abrir(caminho) {
  const router = createMemoryRouter(
    [{ path: "/*", element: <App /> }],
    { initialEntries: [caminho] },
  );
  return render(<RouterProvider router={router} />);
}

describe("Rotas React após atualizar a página", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sem sessão, uma rota interna volta ao login", async () => {
    fetch.mockResolvedValue(resposta(401, { data: null, error: "Não autenticado" }));
    abrir("/turma/15");
    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByAltText("Prefeitura Municipal de Palmeira do Piauí")).toHaveAttribute(
      "src",
      "/static/img/logo2.png",
    );
  });

  it("com sessão de primeiro acesso, a rota interna pede a nova senha", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: { nome: "Ana", papel: "professor", primeiroAcesso: true },
      error: null,
    }));
    abrir("/auditoria");
    expect(await screen.findByRole("heading", { name: "Primeiro acesso" })).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      "/api/me",
      expect.objectContaining({ credentials: "include" }),
    ));
  });
});
