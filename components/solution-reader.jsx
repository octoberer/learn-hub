"use client";

import { Fragment, useState } from "react";
import { blocks, decoded, imagePath } from "../lib/solution-markdown.js";

const entities = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&nbsp;": "\u00a0" };
const plainText = (text) => text.replace(/&(?:lt|gt|amp|quot|#39|nbsp);/g, (key) => entities[key]);

function Illustration({ token, images }) {
  const src = images.get(imagePath(token.href));
  return src ? (
    <img src={src} alt={token.text || ""} />
  ) : (
    <span className="sol-missing">缺少本地配图 · {token.text || token.href}</span>
  );
}

function Deck({ tabs, images }) {
  const [selected, setSelected] = useState(0);
  const index = tabs[selected] ? selected : 0;
  const content = tabs[index].tokens;
  const photo = content.find((t) => t.type === "paragraph" && t.tokens.length === 1 && t.tokens[0].type === "image");
  return (
    <div className="sol-deck">
      <div className="sol-strip" role="group" aria-label="内容页签">
        {tabs.map((t, i) => (
          <button key={i} aria-pressed={index === i} onClick={() => setSelected(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className={photo ? "sol-slide with-picture" : "sol-slide"} aria-live="polite">
        {photo && <Illustration token={photo.tokens[0]} images={images} />}
        <div>
          {content
            .filter((t) => t !== photo)
            .map((t, i) =>
              t.type === "paragraph" && t.tokens.length === 1 && t.tokens[0].type === "strong" ? (
                <span className="sol-pill" key={i}>
                  {plainText(t.tokens[0].text)}
                </span>
              ) : (
                <Fragment key={i}>{node(t, images)}</Fragment>
              ),
            )}
        </div>
      </div>
    </div>
  );
}

// Only these React elements are allowed, including when pasted Markdown contains HTML.
function node(t, images) {
  const children = (ts) => ts?.map((v, i) => <Fragment key={i}>{node(v, images)}</Fragment>);
  const inner = () => children(t.tokens) ?? t.text;
  switch (t.type) {
    case "space":
    case "def":
      return null;
    case "tabs":
      return <Deck tabs={t.tabs} images={images} />;
    case "blockquote":
      return <blockquote>{inner()}</blockquote>;
    case "heading":
      return <h3 id={"section-" + plainText(t.text)}>{inner()}</h3>;
    case "paragraph":
      return <p>{inner()}</p>;
    case "strong":
      return <strong>{inner()}</strong>;
    case "del":
      return <del>{inner()}</del>;
    case "em":
      return <em>{inner()}</em>;
    case "codespan":
      return <code>{t.text}</code>;
    case "code":
      return (
        <pre>
          <code>{t.text}</code>
        </pre>
      );
    case "hr":
      return <hr />;
    case "br":
      return <br />;
    case "image":
      return <Illustration token={t} images={images} />;
    case "link":
      if (t.href.startsWith("#")) return <a href={"#section-" + decoded(t.href.slice(1))}>{inner()}</a>;
      return /^https?:\/\/[^\s]+$/i.test(t.href) ? (
        <a href={t.href} target="_blank" rel="noreferrer">
          {inner()}
        </a>
      ) : (
        inner()
      );
    case "list": {
      const List = t.ordered ? "ol" : "ul";
      return (
        <List>
          {t.items.map((item, i) => (
            <li key={i}>{children(item.tokens)}</li>
          ))}
        </List>
      );
    }
    case "table":
      return (
        <div className="sol-table">
          <table>
            <thead>
              <tr>
                {t.header.map((cell, i) => (
                  <th key={i}>{children(cell.tokens)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j}>{children(cell.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "text":
      return children(t.tokens) ?? plainText(t.text);
    default:
      return t.raw;
  }
}

export function SolutionReader({ doc }) {
  const images = new Map(doc.images.map((i) => [i.path, i.url]));
  return (
    <article className="sol-paper">
      <h1>{doc.title || "未命名方案"}</h1>
      {doc.summary && <p className="sol-muted">{doc.summary}</p>}
      {doc.parts.map((p, i) => {
        let content;
        try {
          content = blocks(p.body);
        } catch (e) {
          return (
            <p key={i} className="warning">
              第 {i + 1} 章 · {e.message}
            </p>
          );
        }
        return (
          <section key={i}>
            {(p.name || i > 0) && <h2 id={"section-" + p.name}>{p.name || "第 " + (i + 1) + " 章"}</h2>}
            {content.map((t, j) => (
              <Fragment key={j}>{node(t, images)}</Fragment>
            ))}
          </section>
        );
      })}
    </article>
  );
}
