// Consume the exact hunks approved by GEKTOR. Fall back to the original
// text if a future wire format cannot be displayed without loss.
export function proposalRows(text) {
  const lines=text.split('\n')
  if(!lines[0].startsWith('--- ') || !lines[1]?.startsWith('+++ '))return null
  const rows=[]
  let before,after,oldLeft=0,newLeft=0
  for(const line of lines.slice(2)){
    const header=line.match(/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@$/)
    if(header){
      if(oldLeft || newLeft)return null
      const start=Number(header[1])
      if(before!==undefined && start>before)rows.push({kind:'fold',count:start-before})
      before=start
      oldLeft=Number(header[2])
      after=Number(header[3])
      newLeft=Number(header[4])
      continue
    }
    if(!line)continue
    if(before===undefined)return null
    if(line==='\\ No newline at end of file'){
      rows.push({kind:'context',text:line})
      continue
    }
    const kind={'+':'add','-':'del',' ':'context'}[line[0]]
    if(!kind)return null
    const row={kind,text:line.slice(1)}
    if(kind!=='add'){row.before=before++;oldLeft--}
    if(kind!=='del'){row.after=after++;newLeft--}
    if(oldLeft<0 || newLeft<0)return null
    rows.push(row)
  }
  return rows.length && !oldLeft && !newLeft?rows:null
}
