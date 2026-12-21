import sanitizeHtml from "sanitize-html";

export function sanitizarDescripcion(
  descripcion: string | null | undefined
): string | null {

  if (typeof descripcion !== "string" || !descripcion.trim()) {
    return null;
  }

  const contenidoSeguro = sanitizeHtml(descripcion, {

    allowedTags: [
      "p", "br",
      "h2", "h3", "h4",
      "strong", "b",
      "em", "i",
      "u", "s", "del",
      "ul", "ol", "li",
      "blockquote",
      "a", "hr",
      "pre", "code",
    ],

    allowedAttributes: {
      a: ["href", "title"],
      p: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
      ol: ["start"],
    },

    allowedStyles: {
      "*": {
        "text-align": [
          /^(left|center|right|justify)$/,
        ],
      },
    },

    allowedSchemes: ["http", "https"],

    allowProtocolRelative: false,

    disallowedTagsMode: "discard",

  });

  return contenidoSeguro.trim() || null;

}