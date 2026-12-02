import { meio } from '../lib/format'

const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g

/** Texto puro com links clicáveis. Links longos são encurtados pelo meio; o endereço completo fica no title. */
export function TextoComLinks({ texto }: { texto: string }) {
  const partes = texto.split(URL_RE)
  return (
    <>
      {partes.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p} target="_blank" rel="noreferrer noopener" title={p}>
            {meio(p.replace(/^https?:\/\/(www\.)?/, ''), 56)}
          </a>
        ) : (
          p
        ),
      )}
    </>
  )
}
