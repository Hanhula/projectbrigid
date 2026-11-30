import Link from "next/link";
import parse, { DOMNode } from "html-react-parser";
import { useState } from "react";
import { Button, Collapse } from "react-bootstrap";
import { fas, faSquare, IconName } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { findIconDefinition } from "@fortawesome/fontawesome-svg-core";

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);
const SAFE_TAG_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9-]*$/;
const RELATIVE_URL_PATTERN = /^[A-Za-z0-9._~-]+$/;

/**
 * WorldAnvil content ends up in anchors and in re-serialized HTML, so every URL
 * has to be checked first: BBCode happily turns `[url=javascript:...]` into a
 * live script link, and `[img]javascript:...[/img]` into a broken image tag.
 * Only http(s), mailto, same-origin paths, fragments and plain identifiers
 * (WorldAnvil article ids/slugs) are allowed through.
 */
export function sanitizeUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) {
    return null;
  }

  const value = rawUrl.trim();

  if (!value) {
    return null;
  }

  // Characters that can never appear literally in a URL and would have to be
  // escaped before they could reach HTML: reject them outright.
  if (/[\s<>"`]/.test(value)) {
    return null;
  }

  if (value.startsWith("#")) {
    return value;
  }

  if (value.startsWith("/")) {
    // Protocol relative URLs ("//evil.example") are not same-origin.
    return value.startsWith("//") ? null : value;
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    try {
      return SAFE_URL_PROTOCOLS.has(new URL(value).protocol) ? value : null;
    } catch {
      return null;
    }
  }

  return RELATIVE_URL_PATTERN.test(value) ? value : null;
}

function escapeAttributeValue(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function elementToString(element: DOMNode): string {
  if (element.type === "text" && "data" in element) {
    return element.data || "";
  }

  if (!("name" in element) || !element.name) {
    return "";
  }

  const tagName = SAFE_TAG_NAME_PATTERN.test(element.name)
    ? element.name
    : "span";

  if (tagName === "br") {
    return "<br>";
  }

  const hasChildren =
    "children" in element && element.children && element.children.length > 0;

  if (hasChildren) {
    const childStrings = element.children.map((child) => {
      return elementToString(child);
    });
    const href = sanitizeUrl(element.attribs.href);

    if (href) {
      return `<${tagName} href="${escapeAttributeValue(
        href,
      )}">${childStrings.join("")}</${tagName}>`;
    }

    return `<${tagName}>${childStrings.join("")}</${tagName}>`;
  }

  return `<${tagName}></${tagName}>`;
}

export const findIconByString = (iconName: string) => {
  const iconDefinition = findIconDefinition({
    prefix: "fas",
    iconName: iconName as IconName,
  });

  if (iconDefinition) {
    return <FontAwesomeIcon icon={iconDefinition} />;
  } else {
    return <FontAwesomeIcon icon={faSquare} />;
  }
};

export const customTransform = (domNode: DOMNode) => {
  if (domNode.type === "tag" && "name" in domNode && domNode.name === "span") {
    const classes = domNode.attribs.class || "";
    const classList = classes.split(" ");
    const faIconClasses = classList.filter((className) =>
      className.startsWith("fa-"),
    );

    const iconNameClass = faIconClasses.pop();

    if (iconNameClass) {
      const iconName = iconNameClass.replace("fa-", "");
      findIconByString(iconName);
    }
  } else if (
    domNode.type === "tag" &&
    "name" in domNode &&
    domNode.name === "customurl" &&
    "children" in domNode
  ) {
    const reactChildren = domNode.children.map(
      (childNode: DOMNode) => {
        if (childNode.type === "text" && "data" in childNode) {
          return childNode.data;
        } else {
          return null;
        }
      },
    );

    const renderedChildren = reactChildren.filter(
      (child: any) => child !== null,
    );
    const href = sanitizeUrl(domNode.attribs.href);

    if (!href) {
      // An unsafe target (for example a javascript: URL) is rendered as text.
      return <span>{renderedChildren}</span>;
    }

    if (href.startsWith("#")) {
      return <a href={href}>{renderedChildren}</a>;
    }

    if (/^https?:/i.test(href)) {
      return (
        <a href={href} rel="noopener noreferrer">
          {renderedChildren}
        </a>
      );
    }

    const articleId = href.replace(/^\/+/, "");
    const fullPath = `/worldanvil/articles/${encodeURIComponent(articleId)}/view`;
    return <Link href={fullPath}>{renderedChildren}</Link>;
  }

  if (
    domNode.type === "tag" &&
    "name" in domNode &&
    domNode.name === "customspoiler"
  ) {
    const spoilerTitle = domNode.children.find(
      (child) => "name" in child && child.name && child.name === "button",
    );
    const spoilerContent = domNode.children.find(
      (child) => "name" in child && child.name && child.name === "collapse",
    );

    if (spoilerTitle && spoilerContent) {
      return (
        <CustomSpoiler
          title={spoilerTitle}
          content={spoilerContent}
        ></CustomSpoiler>
      );
    }
  }
  return domNode; // Return the unchanged node for all other cases
};

export const CustomSpoiler: React.FC<{ title: DOMNode; content: DOMNode }> = ({
  title,
  content,
}) => {
  const [open, setOpen] = useState(false);

  let titleText =
    "children" in title && title.children && "data" in title.children[0]
      ? title.children[0].data
      : "Spoiler";

  let spoilerContentHTML = elementToString(content);
  let parsedContent = parse(spoilerContentHTML, {
    replace: customTransform,
  });

  return (
    <div>
      <Button
        onClick={() => setOpen(!open)}
        aria-controls="spoiler-content"
        aria-expanded={open}
      >
        {titleText || "Spoiler"}
      </Button>
      <Collapse in={open}>
        <div id="spoiler-content">{parsedContent}</div>
      </Collapse>
    </div>
  );
};
