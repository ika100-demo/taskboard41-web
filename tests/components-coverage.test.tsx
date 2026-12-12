import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FeatureCard } from "@/app/_components/feature-card";
import {
  ActivityIcon,
  BoxIcon,
  FlaskIcon,
  HeartPulseIcon,
  RocketIcon,
  SparklesIcon,
  WarningIcon,
} from "@/app/_components/icons";
import Loading from "@/app/loading";

describe("Loading", () => {
  it("renders a loading message in the main landmark", () => {
    render(<Loading />);
    expect(screen.getByRole("main")).toHaveTextContent("Loading tasks");
  });
});

describe("FeatureCard", () => {
  it("renders icon, title and text as a list item", () => {
    render(
      <ul>
        <FeatureCard icon={<span>icon</span>} title="Fast">
          Quick text
        </FeatureCard>
      </ul>,
    );
    expect(screen.getByRole("listitem")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fast" })).toBeInTheDocument();
    expect(screen.getByText("Quick text")).toBeInTheDocument();
    expect(screen.getByText("icon")).toBeInTheDocument();
  });
});

describe("icons", () => {
  it.each([
    ["HeartPulseIcon", HeartPulseIcon],
    ["ActivityIcon", ActivityIcon],
    ["FlaskIcon", FlaskIcon],
    ["BoxIcon", BoxIcon],
    ["RocketIcon", RocketIcon],
    ["WarningIcon", WarningIcon],
    ["SparklesIcon", SparklesIcon],
  ])("%s renders a decorative svg", (_name, Component) => {
    const { container } = render(<Component />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });
});
