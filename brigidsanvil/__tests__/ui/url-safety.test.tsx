import { customTransform, elementToString, sanitizeUrl } from "@/components/ui/ArticleView/CustomRenderers/custom-transforms";
import type { DOMNode } from "html-react-parser";

const createLinkNode = (href: string) =>
  ({
    type: "tag",
    name: "a",
    attribs: { href },
    children: [{ type: "text", data: "click me" }],
  }) as unknown as DOMNode;

const createCustomUrlNode = (href: string) =>
  ({
    type: "tag",
    name: "customurl",
    attribs: { href },
    children: [{ type: "text", data: "entry" }],
  }) as unknown as DOMNode;

describe("sanitizeUrl", () => {
  test.each([
    ["https://www.worldanvil.com/", "https://www.worldanvil.com/"],
    ["http://example.com/page", "http://example.com/page"],
    ["mailto:someone@example.com", "mailto:someone@example.com"],
    ["/worldanvil/statistics", "/worldanvil/statistics"],
    ["#section", "#section"],
    ["1a2b3c4d-5e6f-7a8b", "1a2b3c4d-5e6f-7a8b"],
    ["my-article-slug", "my-article-slug"],
  ])("allows %s", (input, expected) => {
    expect(sanitizeUrl(input)).toBe(expected);
  });

  test.each([
    ["javascript:alert(1)"],
    ["JavaScript:alert(1)"],
    ["java\nscript:alert(1)"],
    ["data:text/html,<script>alert(1)</script>"],
    ["vbscript:msgbox(1)"],
    ["//evil.example/path"],
    ["https://example.com/<script>"],
    [""],
    ["   "],
  ])("rejects %s", (input) => {
    expect(sanitizeUrl(input)).toBeNull();
  });

  test("rejects missing values", () => {
    expect(sanitizeUrl(undefined)).toBeNull();
  });
});

describe("elementToString", () => {
  test("never re-serialises an injectable href", () => {
    const html = elementToString(
      createLinkNode('https://example.com/"onmouseover="alert(1)'),
    );

    expect(html).toBe("<a>click me</a>");
    expect(html).not.toContain("onmouseover");
  });

  test("escapes ampersands in href values so the markup stays well formed", () => {
    const html = elementToString(createLinkNode("https://example.com/?a=1&b=2"));

    expect(html).toBe('<a href="https://example.com/?a=1&amp;b=2">click me</a>');
  });

  test("drops javascript: links entirely", () => {
    const html = elementToString(createLinkNode("javascript:alert(1)"));

    expect(html).toBe("<a>click me</a>");
  });

  test("keeps safe links", () => {
    const html = elementToString(createLinkNode("https://example.com/page"));

    expect(html).toBe('<a href="https://example.com/page">click me</a>');
  });
});

describe("customTransform", () => {
  test("renders javascript: custom URLs as plain text", () => {
    const result = customTransform(createCustomUrlNode("javascript:alert(1)")) as any;

    expect(result.type).toBe("span");
  });

  test("routes article identifiers to the internal viewer", () => {
    const result = customTransform(createCustomUrlNode("article-id")) as any;

    expect(result.props.href).toBe("/worldanvil/articles/article-id/view");
  });

  test("keeps http(s) custom URLs as links", () => {
    const result = customTransform(
      createCustomUrlNode("https://www.worldanvil.com/world"),
    ) as any;

    expect(result.type).toBe("a");
    expect(result.props.href).toBe("https://www.worldanvil.com/world");
    expect(result.props.rel).toBe("noopener noreferrer");
  });
});
