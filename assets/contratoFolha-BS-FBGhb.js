import{D as a}from"./index-DolKE29p.js";/**
 * @license lucide-react v0.456.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const s=a("Settings2",[["path",{d:"M20 7h-9",key:"3s1dr2"}],["path",{d:"M14 17H5",key:"gfn3mx"}],["circle",{cx:"17",cy:"17",r:"3",key:"18b49y"}],["circle",{cx:"7",cy:"7",r:"3",key:"dfmy0x"}]]),n=["CLT","Freelancer","PJ/MEI","Estágio","Autônomo","Pró-labore"];function t(e){switch(e==null?void 0:e.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")){case"clt":return"CLT";case"freelancer":case"freelance":return"Freelancer";case"pj":case"mei":case"pj/mei":return"PJ/MEI";case"estagio":case"estagiario":case"estagiaria":return"Estágio";case"autonomo":case"autonoma":return"Autônomo";case"pro-labore":case"pro labore":return"Pró-labore"}}function i(e,o){const r=new Set([t(e==null?void 0:e.tipoContrato),t(e==null?void 0:e.statusId),t(o)]);return r.delete(void 0),r.size===1?[...r][0]:"A confirmar"}export{s as S,i as c,n as t};
