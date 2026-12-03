/**
 * our little journey - Google Apps Script backend
 * 1) 在 Apps Script 專案設定 Script Properties:
 *    SPREADSHEET_ID = Google 試算表 ID
 *    DRIVE_FOLDER_ID = Google Drive 照片資料夾 ID
 * 2) 執行 initialize() 一次，建立工作表及初始成員。
 * 3) 在 Members 工作表將兩位成員的暱稱、PIN 改成自己的資料。
 */
const SHEETS = { MEMBERS:"Members", RECORDS:"Records", CHALLENGE:"Challenge" };
function initialize() {
  const props=PropertiesService.getScriptProperties();
  const ssId=props.getProperty("SPREADSHEET_ID");
  if(!ssId) throw new Error("請先在 Script Properties 設定 SPREADSHEET_ID");
  const ss=SpreadsheetApp.openById(ssId);
  ensureSheet_(ss,SHEETS.MEMBERS,["name","pin","active"]);
  ensureSheet_(ss,SHEETS.RECORDS,["id","date","name","weight","exercise","breakfast","lunch","dinner","snacks","exerciseMinutes","water","notes","photos","updated"]);
  ensureSheet_(ss,SHEETS.CHALLENGE,["key","value"]);
  if(ss.getSheetByName(SHEETS.MEMBERS).getLastRow()===1){
    ss.getSheetByName(SHEETS.MEMBERS).appendRow(["成員A","1234",true]);
    ss.getSheetByName(SHEETS.MEMBERS).appendRow(["成員B","5678",true]);
  }
  if(!props.getProperty("DRIVE_FOLDER_ID")){
    const folder=DriveApp.createFolder("our little journey - diet photos");
    props.setProperty("DRIVE_FOLDER_ID",folder.getId());
  }
  Logger.log("初始化完成。請修改 Members 工作表的兩組暱稱與 PIN。");
}
function ensureSheet_(ss,name,headers){let sh=ss.getSheetByName(name);if(!sh)sh=ss.insertSheet(name);if(sh.getLastRow()===0)sh.appendRow(headers);return sh}
function doPost(e){
  try{
    const body=JSON.parse((e.postData&&e.postData.contents)||"{}");
    let result;
    if(body.action==="login") result=login_(body);
    else {const user=auth_(body.token);switch(body.action){
      case "getData": result=getData_(user);break;
      case "saveRecord": result=saveRecord_(user,body.record);break;
      case "deleteRecord": result=deleteRecord_(user,body.id);break;
      case "uploadPhoto": result=uploadPhoto_(user,body);break;
      case "saveChallenge": result=saveChallenge_(user,body.challenge);break;
      default: throw new Error("未知的操作");
    }}
    return json_({ok:true,...result});
  }catch(err){return json_({ok:false,error:err.message||String(err)})}
}
function json_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
function ss_(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID"))}
function login_(b){
  const sh=ss_().getSheetByName(SHEETS.MEMBERS),rows=sh.getDataRange().getValues();
  const row=rows.slice(1).find(r=>String(r[0]).trim()===String(b.name).trim()&&String(r[1])===String(b.pin)&&String(r[2]).toLowerCase()!=="false");
  if(!row)throw new Error("暱稱或密碼不正確，請確認 Members 工作表設定。");
  const token=Utilities.getUuid()+Utilities.getUuid();
  CacheService.getScriptCache().put("auth_"+token,String(row[0]),21600);
  return {token,name:String(row[0])};
}
function auth_(token){if(!token)throw new Error("登入已逾期，請重新登入");const user=CacheService.getScriptCache().get("auth_"+token);if(!user)throw new Error("登入已逾期，請重新登入");return user}
function getData_(user){
  const ss=ss_(),members=ss.getSheetByName(SHEETS.MEMBERS).getDataRange().getValues().slice(1).filter(r=>r[0]&&String(r[2]).toLowerCase()!=="false").map(r=>({name:String(r[0])}));
  const rows=ss.getSheetByName(SHEETS.RECORDS).getDataRange().getValues().slice(1);
  const records=rows.filter(r=>r[0]).map(r=>({id:String(r[0]),date:dateString_(r[1]),name:String(r[2]),weight:r[3],exercise:r[4],breakfast:r[5],lunch:r[6],dinner:r[7],snacks:r[8],exerciseMinutes:r[9],water:r[10],notes:r[11],photos:safeJson_(r[12]),updated:r[13]}));
  const cr=ss.getSheetByName(SHEETS.CHALLENGE).getDataRange().getValues().slice(1),challenge={};cr.forEach(r=>{if(r[0])challenge[r[0]]=r[1]});
  return {members,records,challenge};
}
function saveRecord_(user,r){
  if(!r||!r.date)throw new Error("請填寫紀錄日期");
  if(r.name!==user)throw new Error("只能修改自己的紀錄");
  const sh=ss_().getSheetByName(SHEETS.RECORDS),data=sh.getDataRange().getValues(),idx=data.findIndex((x,i)=>i>0&&String(x[0])===String(r.id));
  const row=[r.id,r.date,user,r.weight||"",r.exercise||"",r.breakfast||"",r.lunch||"",r.dinner||"",r.snacks||"",r.exerciseMinutes||"",r.water||"",r.notes||"",JSON.stringify(r.photos||[]),new Date()];
  if(idx>0)sh.getRange(idx+1,1,1,row.length).setValues([row]);else sh.appendRow(row);
  return {saved:true};
}
function uploadPhoto_(user,b){
  if(!b.data||!b.fileName)throw new Error("照片資料不完整");
  const match=String(b.data).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if(!match)throw new Error("照片格式不正確");
  const bytes=Utilities.base64Decode(match[2]),blob=Utilities.newBlob(bytes,match[1],user+"_"+Date.now()+"_"+b.fileName);
  const folder=DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty("DRIVE_FOLDER_ID"));
  const file=folder.createFile(blob);file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  return {photo:{name:file.getName(),url:"https://drive.google.com/uc?export=view&id="+file.getId(),fileId:file.getId()}};
}
function saveChallenge_(user,c){
  if(!c)throw new Error("挑戰資料不完整");
  const sh=ss_().getSheetByName(SHEETS.CHALLENGE),data=sh.getDataRange().getValues(),allowed=["name","startDate","endDate","myStartWeight","myGoalWeight","friendStartWeight","friendGoalWeight"];
  allowed.forEach(k=>{const i=data.findIndex((r,n)=>n>0&&r[0]===k);if(i>0)sh.getRange(i+1,2).setValue(c[k]||"");else sh.appendRow([k,c[k]||""])});
  return {saved:true};
}
function dateString_(v){if(v instanceof Date)return Utilities.formatDate(v,Session.getScriptTimeZone(),"yyyy-MM-dd");return String(v||"").slice(0,10)}
function safeJson_(v){try{return JSON.parse(v||"[]")}catch(e){return []}}

function deleteRecord_(user,id){
  if(!id) throw new Error("缺少紀錄編號");

  const sh=ss_().getSheetByName(SHEETS.RECORDS);
  const data=sh.getDataRange().getValues();

  const idx=data.findIndex((r,i)=>
    i>0 && String(r[0])===String(id)
  );

  if(idx<1) throw new Error("找不到這筆紀錄");

  if(String(data[idx][2])!==String(user)){
    throw new Error("只能刪除自己的紀錄");
  }

  sh.deleteRow(idx+1);

  return {deleted:true};
}
