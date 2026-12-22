const TOKEN =
  /(\/\/[^\n]*|⋯)|("(?:\\.|[^"\\])*")|\b(public|private|protected|abstract|class|void|async|await|var|return|new|if|true|false|long|string|get|set)\b|\b([A-Z]\w*)(?=\()|\b(I?[A-Z]\w*)\b/g
const KINDS = ['comment', 'string', 'keyword', 'call', 'type'] as const

const escapeHtml = (raw: string) => raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 首页代码片段的轻量 C# 着色，按行返回 HTML */
export function highlightCSharp(source: string): string[] {
  return source.split('\n').map((line) => {
    let html = ''
    let last = 0
    for (const match of line.matchAll(TOKEN)) {
      const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)]
      html += escapeHtml(line.slice(last, match.index))
      html += `<span class="tok-${kind}">${escapeHtml(match[0])}</span>`
      last = match.index + match[0].length
    }
    return html + escapeHtml(line.slice(last)) || '&nbsp;'
  })
}
