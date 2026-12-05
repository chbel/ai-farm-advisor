import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Markdown } from "../components/Markdown";

afterEach(cleanup);

describe("Markdown", () => {
  it("renders paragraphs, lists and bold text", () => {
    const { container } = render(
      <Markdown text={"Ce que disent les sources :\n- Cuivre **efficace**\n- Surveiller\n\n1. Un\n2. Deux"} />,
    );
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(container.querySelectorAll("ul li")).toHaveLength(2);
    expect(container.querySelectorAll("ol li")).toHaveLength(2);
    expect(container.querySelector("strong")?.textContent).toBe("efficace");
  });

  it("never interprets HTML from the model", () => {
    const { container } = render(<Markdown text={'<img src=x onerror="alert(1)"> <script>alert(1)</script>'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>");
  });

  it("turns source tags into buttons and data tags into labels", () => {
    const onCite = vi.fn();
    const { getByRole, container } = render(
      <Markdown text="Le Kc est 0,70 [S1]. Pas de pluie [WEATHER]." onCite={onCite} />,
    );
    fireEvent.click(getByRole("button", { name: "S1" }));
    expect(onCite).toHaveBeenCalledWith("S1");
    expect(container.querySelector(".cite-data")?.textContent).toBe("WEATHER");
  });
});
