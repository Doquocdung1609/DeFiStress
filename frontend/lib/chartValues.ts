export function chartNumber(value:unknown,logarithmic=false):number|null {
 if(value==null||value==="")return null;
 const n=Number(value);return !Number.isFinite(n)||(logarithmic&&n<=0)?null:n;
}
export function priceTick(value:number):string{return value===0?"0":Math.abs(value)<.01?value.toExponential(1):new Intl.NumberFormat("vi-VN",{maximumFractionDigits:3,notation:Math.abs(value)>1e6?"compact":"standard"}).format(value);}
