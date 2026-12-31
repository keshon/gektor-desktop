export function memoryText(value){
  const text=value.trim()
  const quote=text[0]
  if((quote==='"'||quote==="'")&&text.indexOf(quote,1)===text.length-1&&text.length>1)return text.slice(1,-1)
  return text
}
