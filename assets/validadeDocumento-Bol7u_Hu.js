import{D as r,e as s}from"./index-Bre7-nnA.js";/**
 * @license lucide-react v0.456.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=r("UserX",[["path",{d:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",key:"1yyitq"}],["circle",{cx:"9",cy:"7",r:"4",key:"nufk8"}],["line",{x1:"17",x2:"22",y1:"8",y2:"13",key:"3nzzx3"}],["line",{x1:"22",x2:"17",y1:"8",y2:"13",key:"1swrse"}]]),o=n=>(n??"").slice(0,10);function u(n,e){const c=e.colaboradorId,i=(e.categoria??"").trim(),a=o(e.dataVencimento);return!c||!i||!a?null:n.find(t=>t.id!==e.id&&t.colaboradorId===c&&(t.categoria??"").trim()===i&&o(t.dataVencimento)===a)??null}const d=["ASO","Exame Periódico"];function f(n,e){const c=new Set(d),i=new Set(e.filter(a=>c.has((a.categoria??"").trim())&&a.colaboradorId).map(a=>a.colaboradorId));return n.filter(a=>!i.has(a.id))}function y(n,e=new Date,c=30){const i=s(n,e);return Number.isFinite(i)?i<0?"Vencido":i<=c?"A vencer":"Válido":"Sem validade informada"}export{d as C,m as U,y as a,u as e,f as s};
