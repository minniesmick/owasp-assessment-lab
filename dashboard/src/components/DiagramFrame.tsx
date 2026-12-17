import { ExternalLink } from 'lucide-react'

/** An archify diagram from public/diagrams/ in a frame, with a link to open it full screen. */
export function DiagramFrame({ file, title, lead, tall = false }: { file: string; title: string; lead?: string; tall?: boolean }) {
  return (
    <div className="gallery">
      <div className="gallery__head">
        {lead && <p className="chain__lead">{lead}</p>}
        <a className="text-link" href={`./diagrams/${file}`} target="_blank" rel="noreferrer">
          Open full screen <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>
      <iframe
        className={`chain__frame${tall ? ' chain__frame--tall' : ''}`}
        src={`./diagrams/${file}`}
        title={`Diagram: ${title}`}
        loading="lazy"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  )
}
