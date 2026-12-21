"use client";

import { useEffect } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import DOMPurify from "dompurify";

import {
  FaBold,
  FaItalic,
  FaUnderline,
  FaStrikethrough,
  FaListUl,
  FaListOl,
  FaAlignLeft,
  FaAlignCenter,
  FaAlignRight,
  FaAlignJustify,
  FaUndo,
  FaRedo,
  FaLink,
  FaUnlink,
  FaEraser,
} from "react-icons/fa";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

// CONVERTIR DESCRIPCIONES ANTERIORES

function prepararContenido(value: string) {

  if (!value) return "";

  const contieneHTML = /<\/?[a-z][^>]*>/i.test(value);

  if (contieneHTML) {
    return DOMPurify.sanitize(value);
  }

  const textoSeguro = value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  return `<p>${textoSeguro.replace(/\n/g, "<br>")}</p>`;

}

// COMPONENTE PRINCIPAL

export default function RichTextEditor({
  value,
  onChange,
  disabled = false,
}: RichTextEditorProps) {

  const editor = useEditor({

    immediatelyRender: false,

    extensions: [

      StarterKit.configure({

        heading: {
          levels: [2, 3, 4],
        },

        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
        },

      }),

      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),

    ],

    content: "",

    editable: !disabled,

    editorProps: {

      attributes: {

        class: "min-h-[250px] p-5 outline-none text-gray-800 leading-relaxed [&_p]:my-2 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-3 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mt-4 [&_h3]:mb-2 [&_h4]:text-lg [&_h4]:font-bold [&_ul]:list-disc [&_ul]:pl-7 [&_ol]:list-decimal [&_ol]:pl-7 [&_li]:my-1 [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4",

        "aria-label": "Descripción de la propiedad",

      },

      transformPastedHTML(html) {

        return DOMPurify.sanitize(html);

      },

    },

    onUpdate: ({ editor }) => {

      onChange(editor.isEmpty ? "" : editor.getHTML());

    },

  });

  // ACTUALIZAR CONTENIDO

  useEffect(() => {

    if (!editor) return;

    const contenido = prepararContenido(value);

    if (editor.getHTML() !== contenido) {

      editor.commands.setContent(contenido, {
        emitUpdate: false,
      });

    }

  }, [editor, value]);

  // HABILITAR O DESHABILITAR

  useEffect(() => {

    if (!editor) return;

    editor.setEditable(!disabled);

  }, [editor, disabled]);

  // ESTADOS DE LAS HERRAMIENTAS

  const estado = useEditorState({

    editor,

    selector: ({ editor }) => ({

      bold: editor?.isActive("bold") ?? false,
      italic: editor?.isActive("italic") ?? false,
      underline: editor?.isActive("underline") ?? false,
      strike: editor?.isActive("strike") ?? false,

      bulletList: editor?.isActive("bulletList") ?? false,
      orderedList: editor?.isActive("orderedList") ?? false,

      left: editor?.isActive({ textAlign: "left" }) ?? false,
      center: editor?.isActive({ textAlign: "center" }) ?? false,
      right: editor?.isActive({ textAlign: "right" }) ?? false,
      justify: editor?.isActive({ textAlign: "justify" }) ?? false,

      link: editor?.isActive("link") ?? false,

      heading2: editor?.isActive("heading", { level: 2 }) ?? false,
      heading3: editor?.isActive("heading", { level: 3 }) ?? false,
      heading4: editor?.isActive("heading", { level: 4 }) ?? false,

      canUndo: editor?.can().undo() ?? false,
      canRedo: editor?.can().redo() ?? false,

    }),

  });

  if (!editor || !estado) {

    return (

      <div className="min-h-[250px] border border-gray-300 rounded-xl p-5 text-gray-500">

        Cargando editor...

      </div>

    );

  }

  // ESTILO DE LOS BOTONES

  function claseBoton(activo = false) {

    return `p-2.5 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
      activo
        ? "bg-[#002861] text-white"
        : "text-gray-700 hover:bg-gray-200"
    }`;

  }

  // AGREGAR ENLACE

  function agregarEnlace() {

    if (!editor) return;

    const enlaceAnterior = editor.getAttributes("link").href ?? "";

    const valor = window.prompt(
      "Introduce la dirección del enlace:",
      enlaceAnterior
    );

    if (valor === null) return;

    if (!valor.trim()) {

      editor.chain().focus().extendMarkRange("link").unsetLink().run();

      return;

    }

    let url: URL;

    try {

      url = new URL(
        /^[a-z][a-z0-9+.-]*:/i.test(valor.trim())
          ? valor.trim()
          : `https://${valor.trim()}`
      );

      if (!["https:", "http:"].includes(url.protocol)) {
        throw new Error("Protocolo inválido");
      }

    } catch {

      window.alert("Introduce un enlace HTTP o HTTPS válido.");

      return;

    }

    editor.chain().focus().extendMarkRange("link").setLink({
      href: url.href,
    }).run();

  }

  // TIPO DE PÁRRAFO

  const tipoParrafo = estado.heading2
    ? "h2"
    : estado.heading3
      ? "h3"
      : estado.heading4
        ? "h4"
        : "p";

  return (

    <div className={`border border-gray-300 rounded-xl overflow-hidden bg-white ${disabled ? "opacity-60" : ""}`}>

      {/* BARRA DE HERRAMIENTAS */}

      <div role="toolbar" aria-label="Formato de descripción" className="flex flex-wrap items-center gap-1 border-b border-gray-300 bg-gray-50 p-2">

        {/* TÍTULOS Y PÁRRAFOS */}

        <select
          aria-label="Tipo de párrafo"
          disabled={disabled}
          value={tipoParrafo}
          onChange={(e) => {

            const tipo = e.target.value;

            if (tipo === "h2") {

              editor.chain().focus().setHeading({ level: 2 }).run();

            } else if (tipo === "h3") {

              editor.chain().focus().setHeading({ level: 3 }).run();

            } else if (tipo === "h4") {

              editor.chain().focus().setHeading({ level: 4 }).run();

            } else {

              editor.chain().focus().setParagraph().run();

            }

          }}
          className="border border-gray-300 rounded-lg bg-white px-3 py-2 text-sm text-gray-700 outline-none"
        >

          <option value="p">Párrafo</option>
          <option value="h2">Título</option>
          <option value="h3">Subtítulo</option>
          <option value="h4">Título pequeño</option>

        </select>

        <div className="h-7 w-px bg-gray-300 mx-1" />

        {/* NEGRITA */}

        <button
          type="button"
          title="Negrita"
          aria-label="Negrita"
          aria-pressed={estado.bold}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={claseBoton(estado.bold)}
        >

          <FaBold />

        </button>

        {/* CURSIVA */}

        <button
          type="button"
          title="Cursiva"
          aria-label="Cursiva"
          aria-pressed={estado.italic}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={claseBoton(estado.italic)}
        >

          <FaItalic />

        </button>

        {/* SUBRAYADO */}

        <button
          type="button"
          title="Subrayado"
          aria-label="Subrayado"
          aria-pressed={estado.underline}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={claseBoton(estado.underline)}
        >

          <FaUnderline />

        </button>

        {/* TACHADO */}

        <button
          type="button"
          title="Tachado"
          aria-label="Tachado"
          aria-pressed={estado.strike}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={claseBoton(estado.strike)}
        >

          <FaStrikethrough />

        </button>

        <div className="h-7 w-px bg-gray-300 mx-1" />

        {/* LISTA CON VIÑETAS */}

        <button
          type="button"
          title="Lista con viñetas"
          aria-label="Lista con viñetas"
          aria-pressed={estado.bulletList}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={claseBoton(estado.bulletList)}
        >

          <FaListUl />

        </button>

        {/* LISTA NUMERADA */}

        <button
          type="button"
          title="Lista numerada"
          aria-label="Lista numerada"
          aria-pressed={estado.orderedList}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={claseBoton(estado.orderedList)}
        >

          <FaListOl />

        </button>

        <div className="h-7 w-px bg-gray-300 mx-1" />

        {/* ALINEACIÓN IZQUIERDA */}

        <button
          type="button"
          title="Alinear a la izquierda"
          aria-label="Alinear a la izquierda"
          aria-pressed={estado.left}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          className={claseBoton(estado.left)}
        >

          <FaAlignLeft />

        </button>

        {/* CENTRAR */}

        <button
          type="button"
          title="Centrar"
          aria-label="Centrar"
          aria-pressed={estado.center}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          className={claseBoton(estado.center)}
        >

          <FaAlignCenter />

        </button>

        {/* ALINEACIÓN DERECHA */}

        <button
          type="button"
          title="Alinear a la derecha"
          aria-label="Alinear a la derecha"
          aria-pressed={estado.right}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          className={claseBoton(estado.right)}
        >

          <FaAlignRight />

        </button>

        {/* JUSTIFICAR */}

        <button
          type="button"
          title="Justificar"
          aria-label="Justificar"
          aria-pressed={estado.justify}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          className={claseBoton(estado.justify)}
        >

          <FaAlignJustify />

        </button>

        <div className="h-7 w-px bg-gray-300 mx-1" />

        {/* AGREGAR ENLACE */}

        <button
          type="button"
          title="Agregar enlace"
          aria-label="Agregar enlace"
          aria-pressed={estado.link}
          disabled={disabled}
          onClick={agregarEnlace}
          className={claseBoton(estado.link)}
        >

          <FaLink />

        </button>

        {/* QUITAR ENLACE */}

        <button
          type="button"
          title="Quitar enlace"
          aria-label="Quitar enlace"
          disabled={disabled || !estado.link}
          onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
          className={claseBoton()}
        >

          <FaUnlink />

        </button>

        {/* LIMPIAR FORMATO */}

        <button
          type="button"
          title="Limpiar formato"
          aria-label="Limpiar formato"
          disabled={disabled}
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().unsetTextAlign().run()}
          className={claseBoton()}
        >

          <FaEraser />

        </button>

        <div className="h-7 w-px bg-gray-300 mx-1" />

        {/* DESHACER */}

        <button
          type="button"
          title="Deshacer"
          aria-label="Deshacer"
          disabled={disabled || !estado.canUndo}
          onClick={() => editor.chain().focus().undo().run()}
          className={claseBoton()}
        >

          <FaUndo />

        </button>

        {/* REHACER */}

        <button
          type="button"
          title="Rehacer"
          aria-label="Rehacer"
          disabled={disabled || !estado.canRedo}
          onClick={() => editor.chain().focus().redo().run()}
          className={claseBoton()}
        >

          <FaRedo />

        </button>

      </div>

      {/* ÁREA DE ESCRITURA */}

      <div className="max-h-[450px] overflow-y-auto">

        <EditorContent editor={editor} />

      </div>

      {/* PIE DEL EDITOR */}

      <div className="border-t border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-500 flex flex-wrap justify-between gap-2">

        <span>

          Puedes pegar contenido con formato.

        </span>

        <span>

          {editor.getText().length} caracteres

        </span>

      </div>

    </div>

  );

}