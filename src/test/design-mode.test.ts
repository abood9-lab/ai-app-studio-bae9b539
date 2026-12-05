import { describe, expect, it } from "vitest";
import { DESIGN_SCRIPT, describeDesignChange, type DesignPick } from "@/lib/design-mode";
import { designPolicy } from "@/lib/design-policy";

const pick: DesignPick = {
  selector: "body > h1:nth-of-type(1)", tag: "h1", text: "Hello", color: "#000000",
  background: "", fontSize: "32px", fontWeight: "700", radius: "0px", padding: "0px", html: "<h1>Hello</h1>",
};

describe("describeDesignChange", () => {
  it("returns nothing when no value changed", () => {
    expect(describeDesignChange(pick, { text: "Hello", color: "#000000" })).toBe("");
  });
  it("lists only the changed values", () => {
    const out = describeDesignChange(pick, { text: "Hi", color: "#000000", fontSize: "40px" });
    expect(out).toContain('text: "Hi"');
    expect(out).toContain("font size: 40px");
    expect(out).not.toContain("text color");
  });
  it("includes alignment and spacing changes in the saved design instruction", () => {
    const out = describeDesignChange(pick, { textAlign: "center", margin: "24px", lineHeight: "1.5" });
    expect(out).toContain("text alignment: center");
    expect(out).toContain("margin: 24px");
    expect(out).toContain("line height: 1.5");
  });
  it("focuses design on appearance", () => {
    expect(designPolicy.focus).toEqual(["layout", "colours", "typography", "spacing", "imagery", "motion"]);
    expect(designPolicy.allowBehaviorChanges).toBe(false);
  });
  it("preserves data and existing features in design mode", () => {
    expect(designPolicy.allowDataChanges).toBe(false);
    expect(designPolicy.preserveExistingFeatures).toBe(true);
    expect(designPolicy.allowNewDependencies).toBe(false);
  });
  it("selects nested elements and applies and resets live edits without losing their original style", () => {
    document.body.innerHTML = '<main id="app"><section><h1 style="color: red">Hello</h1></section></main>';
    window.eval(DESIGN_SCRIPT.replace(/^<script>|<\/script>$/g, ""));
    const dispatch = (data: Record<string, unknown>) => window.dispatchEvent(new MessageEvent("message", { source: window, data: { source: "whiterchat-parent", ...data } }));
    dispatch({ designMode: true });
    const heading = document.querySelector("h1");
    if (!heading) throw new Error("Missing heading");
    heading.click();
    const selector = "body > main:nth-of-type(1) > section:nth-of-type(1) > h1:nth-of-type(1)";
    dispatch({ designApply: { selector, change: { text: "Updated", textAlign: "center", margin: "24px", lineHeight: "1.5" } } });
    expect(heading.textContent).toBe("Updated");
    expect(heading.style.textAlign).toBe("center");
    expect(heading.style.margin).toBe("24px");
    dispatch({ designReset: selector });
    expect(heading.textContent).toBe("Hello");
    expect(heading.getAttribute("style")).toBe("color: red");
    dispatch({ designMode: false });
  });
});

import { describeDesignChange as describeExtra } from "@/lib/design-mode";
describe("extended design edits", () => {
  const base = { selector: "body > h1", tag: "h1", text: "Hi", color: "", background: "", fontSize: "16px", fontWeight: "400", radius: "0px", padding: "0px", html: "<h1>Hi</h1>", shadow: "none" };
  it("describes shadow, gradient and element actions", () => {
    const out = describeExtra(base, { shadow: "0 0 4px red", gradient: "linear-gradient(red,blue)", remove: true });
    expect(out).toContain("box shadow: 0 0 4px red");
    expect(out).toContain("background: linear-gradient(red,blue)");
    expect(out).toContain("remove this element");
  });
  it("ignores an unchanged shadow", () => {
    expect(describeExtra(base, { shadow: "none" })).toBe("");
  });
});
