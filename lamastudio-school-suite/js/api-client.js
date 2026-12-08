/** Lama School Suite — role-isolated Google Apps Script API client */
const API_URL = 'https://script.google.com/macros/s/AKfycbz8Num29Df94i-TNlX4ggN6nveyVLpoPDo4feStMXV3DuAx-JoRD3nZH1Q90kVuEH57/exec';
const LamaAPI = (() => {
  const ROLES = ['school','teacher','student','admin','staff'];
  const legacyKey = 'lamastudio_session';
  const key = role => 'lamastudio_session_' + role;
  const activeKey = 'lamastudio_active_role';
  const parse = value => { try { return value ? JSON.parse(value) : null; } catch (_) { return null; } };
  function migrate() {
    const old = parse(localStorage.getItem(legacyKey));
    if (old && ROLES.includes(old.role) && !localStorage.getItem(key(old.role))) {
      localStorage.setItem(key(old.role), JSON.stringify(old));
    }
    if (old) localStorage.removeItem(legacyKey);
  }
  migrate();
  function activeRole() { return sessionStorage.getItem(activeKey) || 'school'; }
  function getSession(role) { return parse(localStorage.getItem(key(role || activeRole()))); }
  function setSession(session) {
    if (!session || !ROLES.includes(session.role)) throw Error('Invalid login role.');
    localStorage.setItem(key(session.role), JSON.stringify(session));
    sessionStorage.setItem(activeKey, session.role);
  }
  function clearSession(role) {
    const target = role || activeRole();
    localStorage.removeItem(key(target));
    if (activeRole() === target) sessionStorage.removeItem(activeKey);
  }
  function isLoggedIn(role) { return !!getSession(role); }
  function authFieldsFor(session) {
    if (!session) return {};
    if (session.role === 'staff') return { role:'staff', schoolId:session.schoolId, staffId:session.staffId, apiKey:session.apiKey };
    if (session.role === 'teacher') return { role:'teacher', schoolId:session.schoolId, teacherId:session.teacherId || session.id, apiKey:session.apiKey };
    if (session.role === 'student') return { role:'student', schoolId:session.schoolId, studentId:session.studentId || session.id, apiKey:session.apiKey };
    if (session.role === 'admin') return { role:'admin', adminApiKey:session.adminApiKey };
    return { role:'school', schoolId:session.schoolId, apiKey:session.apiKey };
  }
  async function callApi(action, payload = {}, method = 'POST') {
    const schoolScoped = ['financeRead','financePeople','financeAdd','financeVoid','financeSavePerson'].includes(action) || (['list','get','add','update','remove'].includes(action)&&payload.collection==='fees'&&activeRole()==='school') || ['esheetCapability','esheetRegister','esheetLookup','saveSchoolWorkingWeek','planningSaveBatch','staffAdminDirectory','staffAdminSave','staffSavePolicy'].includes(action) || (['list','get','add','update','remove'].includes(action) && payload.collection==='teacherAttendance' && activeRole()==='school') || /^feeLedger(?:Read|Issue|Pay|Reverse)$/.test(action) || action === 'bulkAttendance' || action === 'clearStudentAttendanceDate' || (['list','add'].includes(action) && payload.collection === 'notifications' && activeRole()==='school' && !!sessionStorage.getItem('lama_school_admin_auth')) || action === 'syllabusAdminReadPlan' || action === 'pingTeacher' || action === 'getSchoolConfig' || action === 'getSchoolClassOptions' || action === 'getTeacherManagementBootstrap' || action === 'addTeacher' || (['list','get','add','create','update','remove','delete'].includes(action) && payload.collection === 'teachers') || (action === 'list' && ['students','attendance'].includes(payload.collection) && (activeRole()==='school' && (getSession()?.role === 'school' || !!sessionStorage.getItem('lama_school_admin_auth'))));
    const session = schoolScoped ? (getSession('school') || getSession()) : getSession();
    const body = Object.assign({action}, authFieldsFor(session), payload);
    // Administrator login can be token-only: never require or fabricate a school API key.
    // The backend verifies the admin token and resolves the real key server-side.
    if (schoolScoped && (!body.schoolId || !body.apiKey)) {
      let auth=null;
      try { auth=parse(sessionStorage.getItem('lama_school_admin_auth')); } catch (_) {}
      if(auth?.schoolId && auth?.token){body.role='school';body.schoolId=auth.schoolId;body.token=auth.token;}
    }
    if (schoolScoped) {
      let adminAuth = null;
      try { adminAuth = parse(sessionStorage.getItem('lama_school_admin_auth')); } catch (_) {}
      if (adminAuth?.schoolId && adminAuth?.token && (!body.schoolId || body.schoolId === adminAuth.schoolId)) {
        body.role = 'school';
        body.schoolId = adminAuth.schoolId;
        body.token = adminAuth.token;
      }
    }
    try { const auth=parse(sessionStorage.getItem('lama_school_admin_auth')); if(body.role==='school' && auth?.schoolId===body.schoolId && auth.token)body.token=auth.token; } catch(_) {}
    let response;
    try {
      if (method === 'GET') {
        const params = new URLSearchParams();
        Object.entries(body).forEach(([k,v]) => { if (v !== undefined && v !== null) params.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v)); });
        response = await fetch(API_URL + '?' + params.toString(), {method:'GET',redirect:'follow'});
      } else {
        response = await fetch(API_URL, {method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),redirect:'follow'});
      }
    } catch (e) { throw Error('Network request failed. Check connection, deployed Apps Script URL, and browser console. ' + e.message); }
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch (_) { throw Error('Server returned non-JSON (HTTP ' + response.status + '). Verify Apps Script deployment access and URL.'); }
    if (!response.ok || data.status !== 'success') throw Error(data.message || 'Server rejected ' + action + ' (HTTP ' + response.status + ')');
    return data;
  }
  const loginResult = async (action, payload, property, role) => {
    const data = await callApi(action,payload);
    if (!data[property]) throw Error('Login response is missing ' + property);
    const session = Object.assign({},data[property],{role});
    if (role === 'school' && (!String(session.schoolId||'').trim() || !String(session.apiKey||'').trim())) {
      throw Error('School login response is missing school ID or API key. Check the School Registry row and deployed Apps Script loginSchool endpoint.');
    }
    setSession(session);
    return session;
  };
  function requireLogin(role, page) {
    if (!getSession(role)) { location.href = page || 'login.html'; return false; }
    sessionStorage.setItem(activeKey,role);
    return true;
  }
  function requireAnyLogin(roles,page) {
    const role = roles.find(r => getSession(r));
    if (!role) { location.href = page || 'login.html'; return false; }
    sessionStorage.setItem(activeKey,role);
    return true;
  }
  async function getActiveSchool() {
    const session = getSession('school'); if (!session) return null;
    try { const d=await callApi('getSchoolConfig',{},'POST'); const merged=Object.assign({},session,d.school); merged.schoolId=session.schoolId; merged.apiKey=session.apiKey; localStorage.setItem(key('school'),JSON.stringify(merged)); return merged; }
    catch(e) { console.warn('School profile unavailable:',e.message); return session; }
  }
  async function getVerifiedSchoolConfig() {
    const session=getSession('school'),auth=parse(sessionStorage.getItem('lama_school_admin_auth'));const expected=session?.schoolId||auth?.schoolId;if(!expected)throw Error('School sign-in required.');
    if(session?.schoolId&&auth?.schoolId&&String(session.schoolId)!==String(auth.schoolId))throw Error('School login and administrator session do not match.');
    const d=await callApi('getSchoolConfig',{},'POST'),school=d.school;
    if(!school||String(school.schoolId)!==String(expected))throw Error('School profile verification failed.');
    return school;
  }
  async function updateSchoolConfig(patch) { const d=await callApi('updateSchoolConfig',{patch}); setSession(Object.assign({},getSession(),d.school)); return d.school; }
  function deriveShortCode(name) { return String(name||'SCH').split(/\s+/).map(w=>w[0]).join('').toUpperCase().slice(0,3)||'SCH'; }
  return {
    getSession,setSession,clearSession,logout:clearSession,isLoggedIn,requireLogin,requireAnyLogin,
    register:()=>Promise.reject(Error('Use the school application and activation process.')),
    requestSchoolRegistration:async data=>(await callApi('requestSchoolRegistration',data)).result,
    activateSchoolApplication:async data=>(await callApi('activateSchoolApplication',data)).result,
    adminApplications:async()=>(await callApi('adminApplications')).requests,
    reviewSchoolApplication:async(requestId,decision)=>(await callApi('reviewSchoolApplication',{requestId,decision})).result,
    login:(email,password)=>loginResult('login',{email,password},'school','school'),
    teacherLogin:(schoolId,email,password)=>loginResult('teacherLogin',{schoolId,email,password},'teacher','teacher'),
    staffLogin:(schoolId,loginId,password)=>loginResult('staffLogin',{schoolId,loginId,password,role:'staff',apiKey:'',staffId:''},'result','staff'),
    saveSchoolWorkingWeek:async(weeklyOff,expected)=>(await callApi('saveSchoolWorkingWeek',{weeklyOff,expected})).result,
    planningSaveBatch:async jobs=>(await callApi('planningSaveBatch',{jobs})).result,
    staffAdminDirectory:async()=>(await callApi('staffAdminDirectory')).result,
    staffAdminSave:async staff=>(await callApi('staffAdminSave',{staff})).result,
    staffSavePolicy:async policy=>(await callApi('staffSavePolicy',{policy})).result,
    staffOwnAttendance:async month=>(await callApi('staffOwnAttendance',{month})).result,
    studentLogin:(schoolId,enrlNo,password)=>loginResult('studentLogin',{schoolId,enrlNo,password},'student','student'),
    schoolAdminSetup: (schoolId, ownerEmail, ownerPassword, adminUsername, adminPassword) => callApi('schoolAdminSetup',{schoolId,ownerEmail,ownerPassword,adminUsername,adminPassword}),
    schoolAdminLogin: (schoolId, adminUsername, adminPassword) => callApi('schoolAdminLogin',{schoolId,adminUsername,adminPassword}),
    esheetCapability:async()=> (await callApi('esheetCapability',{},'POST')).result,
    esheetRegister:async(items,exam)=> (await callApi('esheetRegister',{items,exam},'POST')).result,
    esheetLookup:async(code)=> (await callApi('esheetLookup',{code},'POST')).result,
    schoolAdminVerify: (schoolId, token) => callApi('schoolAdminVerify',{schoolId,token}),
    adminLogin:password=>loginResult('adminLogin',{password},'admin','admin'),
    getActiveSchool,getVerifiedSchoolConfig,updateSchoolConfig,deriveShortCode,
    getDashboardStats:async()=> (await callApi('getDashboardStats',{},'GET')).stats,
    // Pilot ledger: keep requestId and the exact payload for uncertain retries.
    financeRead:async()=> (await callApi('financeRead',{},'POST')).result,
    financePeople:async()=> (await callApi('financePeople',{},'POST')).result,
    financeAdd:async(type,record)=> (await callApi('financeAdd',{type,record},'POST')).result,
    financeVoid:async(type,id)=> (await callApi('financeVoid',{type,id},'POST')).result,
    financeSavePerson:async(name,personRole)=> (await callApi('financeSavePerson',{name,personRole},'POST')).result,
    feeLedgerRead:async()=> (await callApi('feeLedgerRead',{},'POST')).result,
    feeLedgerIssue:async(requestId,request)=> (await callApi('feeLedgerIssue',{requestId,request},'POST')).result,
    feeLedgerPay:async(requestId,request)=> (await callApi('feeLedgerPay',{requestId,request},'POST')).result,
    studentHomeworkCompletion:async()=>(await callApi('studentHomeworkCompletion',{},'POST')).result,
    studentHomeworkSetCompletion:async(homeworkId,completed)=>(await callApi('studentHomeworkSetCompletion',{homeworkId,completed},'POST')).result,
    homeworkCompletionReport:async date=>(await callApi('homeworkCompletionReport',{date},'POST')).result,
    lessonPlanner:async(operation,details={})=>(await callApi('lessonPlanner',{...details,operation},'POST')).result,
    teacherHomeworkBatch:async(batchId,day,entries)=>(await callApi('teacherHomeworkBatch',{batchId,day,entries},'POST')).result,
    teacherUpdateStudentProfile:async(studentId,patch,expected)=>(await callApi('teacherUpdateStudentProfile',{studentId,patch,expected},'POST')).result,
    feeLedgerReverse:async(requestId,request)=> (await callApi('feeLedgerReverse',{requestId,request},'POST')).result,
    getStudentFeeSummary:async studentId=>(await callApi('getStudentFeeSummary',{studentId},'GET')).summary,
    getMainDashboardData:async()=> (await callApi('getMainDashboardData',{},'GET')).data,
    pingTeacher:async(teacherId,message)=>(await callApi('pingTeacher',{teacherId,message})).ping,
    acknowledgePing:async pingId=>(await callApi('acknowledgePing',{pingId})).ping,
    addTeacher:async teacher=>(await callApi('addTeacher',{teacher})).teacher,
    getSchoolClassOptions:async()=>{ const d=await callApi('getSchoolClassOptions',{},'POST'); return d.classes; },
    getTeacherManagementBootstrap:async()=>callApi('getTeacherManagementBootstrap',{},'POST'),
    adminListSchools:async()=>(await callApi('adminListSchools',{},'GET')).schools,
    adminSetSubscription:async(schoolId,details)=>(await callApi('adminSetSubscription',{schoolId,details})).result,
    getSubscriptionStatus:async()=>(await callApi('getSubscriptionStatus',{},'GET')).subscription,
    adminSetStatus:async(schoolId,newStatus)=>(await callApi('adminSetStatus',{schoolId,newStatus})).result,
    adminResetPassword:async schoolId=>(await callApi('adminResetPassword',{schoolId})).result,
    bulkAttendance:async(date,records)=>(await callApi('bulkAttendance',{date,records})).result,
    previewStudentIds:async prefix=>(await callApi('previewStudentIds',{prefix})).result,
    applyStudentIds:async prefix=>(await callApi('applyStudentIds',{prefix})).result,
    importStudentsBatch:async records=>(await callApi('importStudentsBatch',{records})).result,
    reassignSyllabusProgress:async(planId,fromTeacherId,toTeacherId,reason)=>(await callApi('syllabusReassignProgress',{planId,fromTeacherId,toTeacherId,reason},'POST')).result,
    getSchoolSyllabusProgress:async sessionId=>(await callApi('syllabusSchoolProgress',{sessionId},'POST')).report,
    getAdminSyllabusProgress:async planId=>(await callApi('syllabusAdminProgress',{planId},'POST')).progress,
    listSyllabusProgress:async planId=>(await callApi('syllabusTeacherProgress',{planId,operation:'list'},'POST')).updates,
    saveSyllabusProgress:async(planId,lessonKey,progressStatus,completedAt='')=>(await callApi('syllabusTeacherProgress',{planId,operation:'save',lessonKey,progressStatus,completedAt},'POST')).result,
    createSyllabusDraft:async draft=>(await callApi('syllabusCreateDraft',{draft},'POST')).result,
    changeSyllabusStatus:async(planId,to,expectedVersion,reason='')=>(await callApi('syllabusChangeStatus',{planId,to,expectedVersion,reason},'POST')).result,
    listSyllabusPlans:async()=>(await callApi('syllabusListPlans',{},'POST')).plans,
    getAdminSyllabusPlan:async planId=>{const data=await callApi('syllabusAdminReadPlan',{planId},'POST');return {plan:data.plan,audit:data.audit};},
    getPublishedSyllabusPlan:async planId=>(await callApi('syllabusPublishedPlans',{planId},'POST')).plan,
    list:async collection=>(await callApi('list',{collection},['fees','teachers','students','attendance','resources','homework','teacherAttendance'].includes(collection)?'POST':'GET')).records,
    get:async(collection,id)=>(await callApi('get',{collection,id},'GET')).record,
    clearStudentAttendanceDate:async(date,className,previewOnly,confirmText)=>(await callApi('clearStudentAttendanceDate',{date,className,previewOnly,confirmText})).result,
    bulkDeleteStudents:async ids=>(await callApi('bulkDeleteStudents',{ids})).result,
    whatsappSettings:async()=>(await callApi('waSettings')).settings,
    whatsappConnect:async configuration=>(await callApi('waConnect',{configuration})).settings,
    whatsappDisconnect:async()=>(await callApi('waDisconnect')).settings,
    whatsappSendTemplates:async(recipients,templateName,language)=>(await callApi('waSendTemplates',{recipients,templateName,language})).result,
    add:async(collection,record)=>(await callApi('add',{collection,record})).record,
    update:async(collection,id,patch)=>(await callApi('update',{collection,id,patch})).record,
    remove:async(collection,id)=>{await callApi('remove',{collection,id});}
  };
})();
