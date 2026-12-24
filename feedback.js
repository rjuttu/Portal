// Drafts never enter Board storage, sync, clipboard or exports.
const responseDrafts=new Map();
function openFeedback(kind){
  const survey=kind==="survey";
  const out=sheet(survey?"Quick survey":"Feedback");
  panel.classList.add("feedbackSheet");
  if(responseDrafts.has(kind)){
    out.append(responseDrafts.get(kind));
    return;
  }
  const form=el(out,"form");
  form.className="feedbackForm";
  form.autocomplete="off";
  responseDrafts.set(kind,form);
  function control(tag,name,title){
    const input=el(el(form,"label",title),tag);
    input.name=name;
    input.setAttribute("aria-label",title);
    return input;
  }
  function choice(name,title,choices){
    const select=control("select",name,title);
    select.required=true;
    el(select,"option","Choose one").value="";
    for(const v of choices)el(select,"option",v);
  }
  if(survey){
    choice("purpose","What brings you to Portal?",["Move files","Share notes or links","Work together","Organize a Board","Just looking"]);
    choice("ease","How easy was it to get started?",["Very easy","Easy","Okay","Difficult","Very difficult","Haven’t tried yet"]);
  }else{
    choice("category","What’s on your mind?",["Suggestion","Bug report","Feature request","Something else"]);
  }
  choiceRating();
  function choiceRating(){
    const field=control("select","rating","Overall experience (optional)");
    el(field,"option","Skip rating").value="";
    for(const [index,label] of ["Poor","Fair","Okay","Good","Excellent"].entries())
      el(field,"option",(index+1)+" · "+label).value=String(index+1);
    return field;
  }
  const message=control("textarea","message",survey?"What would you change? (optional)":"Your feedback");
  message.required=!survey;message.rows=4;message.maxLength=3000;
  message.placeholder=survey?"One thing that would help…":"What worked or got in your way?";
  message.oninput=()=>message.setCustomValidity("");
  const reply=control("input","reply","Reply email (optional)");
  reply.type="email";reply.maxLength=254;reply.placeholder="you@example.com";
  const trap=el(form,"input");
  trap.className="trap";trap.name="website";trap.tabIndex=-1;trap.setAttribute("aria-hidden","true");
  const disclosure=el(form,"small","Only your answers are sent. Leave out passwords, invite codes and private files.");
  const checkDelivery=()=>fetch("/feedback-mode",{signal:AbortSignal.timeout(8000),cache:"no-store",credentials:"omit"})
    .then(r=>{if(!r.ok)throw Error();return r.json()}).then(mode=>{
      disclosure.textContent=(mode.email?"Portal uses FormSubmit for email and saves responses privately if forwarding is unconfirmed. ":"Answers go to Portal’s private inbox. ")+
        "Leave out passwords, invite codes and private files.";
      return mode.email?"email":"inbox";
    }).catch(()=>null);
  let delivery=checkDelivery();
  let lastPayload,receiptId;
  const status=el(form,"small");status.setAttribute("role","status");
  const send=el(form,"button",survey?"Submit survey":"Send feedback");
  send.type="submit";send.className="primary";
  const discard=btn("Discard draft",()=>{
    if(!discard.dataset.confirm){
      discard.dataset.confirm="yes";discard.textContent="Confirm discard";return;
    }
    responseDrafts.delete(kind);form.reset();panel.close();
  },false,form);
  discard.className="discardResponse";
  discard.type="button";discard.hidden=true;
  form.oninput=()=>{discard.hidden=false;discard.textContent="Discard draft";delete discard.dataset.confirm};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(send.disabled)return;
    if(!survey && !message.value.trim()){
      message.setCustomValidity("Please write a message.");message.reportValidity();return;
    }
    const payload=JSON.stringify({kind,...Object.fromEntries(new FormData(form))});
    if(lastPayload!==payload){receiptId=crypto.randomUUID();lastPayload=payload}
    const lock=value=>{for(const n of form.elements)n.disabled=value};
    lock(true);status.textContent="Sending…";
    try{
      const destination=await delivery;
      if(!destination){delivery=checkDelivery();status.textContent="Offline. Reconnect and try again. Your draft is still here.";return}
      const res=await fetch("/feedback",{method:"POST",headers:{"Content-Type":"application/json","X-Portal-Delivery":destination,"X-Response-ID":receiptId},body:payload,credentials:"omit",signal:AbortSignal.timeout(15000)});
      const receipt=res.ok?await res.json():null;
      if(!receipt?.accepted){
        if(res.status===409)delivery=checkDelivery();
        status.textContent=res.status===409?"Delivery settings changed. Review the notice and submit again.":res.status===429?"Too many submissions. Please try again later.":"Couldn’t submit. Your draft is still here.";
        return;
      }
      responseDrafts.delete(kind);
      form.replaceChildren();
      el(form,"strong",survey?"Thanks for taking the survey.":"Thanks for your feedback.");
      el(form,"small",receipt.savedPrivately?"Saved in Portal’s private inbox. Email forwarding wasn’t confirmed. No need to resend.":"Your response was submitted.").setAttribute("role","status");
      const done=btn("Done",()=>panel.close(),true,form);
      done.type="button";
      if(panel.open && form.isConnected)done.focus();
      else say("Response submitted");
    }catch{status.textContent="Couldn’t confirm delivery. Your draft is still here."}
    finally{lock(false)}
  };
}
document.getElementById("surveyEntry").onclick=()=>openFeedback("survey");
document.getElementById("feedbackTab").onclick=()=>openFeedback("feedback");

