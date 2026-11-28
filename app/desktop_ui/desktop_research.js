(() => {
  "use strict";
  const R=window.RLab,{$,$$,state,invoke,navigate,icons,toast,escapeHtml,dateLabel,statusBadge,emptyRow,nativeDialog,openDialog,paginate,renderPagination,setAssistantContext}=R;
  const fields=["title","status","experiment_date","executor_snapshot","location","objective","background","hypothesis","design","materials_conditions","expected_result","actual_process_summary","actual_result","analysis","conclusion","next_steps"];
  let selectedExportId=null,recordsPage=1,recordsPageSize=20,recordItems=[],recordSelection=new Set();
  let exportPage=1,exportPageSize=20,exportItems=[],exportSelection=new Set();
  let projectsPage=1,projectsPageSize=20,projectItems=[],projectSelection=new Set(),homeCalendarEvents=new Map();
  const projectViewStates=new Map(),projectPicker={type:null,items:[],selection:new Set(),page:1,pageSize:10,search:""};
  const recordEditSurface=$("#record-edit-surface"),recordInlineDetail=$("#record-inline-detail");
  if(recordEditSurface&&recordInlineDetail)recordEditSurface.append(recordInlineDetail);
  const recordTabs=$(".record-view-tabs",recordInlineDetail);
  for(const panel of $$(".record-subview")){
    const tabs=recordTabs.cloneNode(true);
    for(const button of $$("button",tabs)){
      const current=button.dataset.recordView===panel.dataset.viewPanel;
      button.classList.toggle("active",current);
      if(current)button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    }
    $(".page-head",panel).after(tabs);
  }

  async function home(){
    const data=state.dashboard||{projects:[],recent_records:[],counts:{}};const records=data.recent_records||[];const resume=records[0];
    if(resume){$("#resume-strip").hidden=false;$("#resume-strip").dataset.recordId=resume.id;$("#resume-title").textContent=resume.title;$("#resume-project").textContent=`所属项目：${resume.project_title}`;$("#resume-time").textContent=`最后编辑：${dateLabel(resume.updated_at,true)}`;}else $("#resume-strip").hidden=true;
    const counts=data.counts||{};
    [["dashboard-project-count",counts.projects],["dashboard-record-count",counts.records],["dashboard-task-count",counts.open_tasks],["dashboard-file-count",counts.files]].forEach(([id,value])=>{const node=$("#"+id);if(node)node.textContent=Number(value)||0;});
    const focus=[["flask-conical","进行中实验","查看进行中的实验记录",counts.in_progress||0,"records",{status:"in_progress"}],["scan-line","待分析记录",`${counts.awaiting_analysis||0} 条需要处理`,counts.awaiting_analysis||0,"records",{status:"awaiting_analysis"}],["folder-kanban","研究项目",`${counts.projects||0} 个项目`,counts.projects||0,"projects"],["calendar-check","本周周报","查看本周进展","查看","weekly"]];
    $("#focus-list").innerHTML=focus.map(x=>`<button class="focus-item" data-home-focus-view="${x[4]}" ${x[5]?`data-home-focus-params='${escapeHtml(JSON.stringify(x[5]))}'`:""} type="button"><span class="object-icon"><i data-lucide="${x[0]}"></i></span><span><b>${x[1]}</b><small>${x[2]}</small></span><strong>${x[3]}</strong><i data-lucide="chevron-right"></i></button>`).join("");
    $("#recent-records").innerHTML=records.length?records.slice(0,5).map(item=>`
      <tr data-open-record="${item.id}">
        <td><button class="record-cell workbench-row-link" type="button" title="${escapeHtml(item.title)}"><i data-lucide="flask-conical"></i><span>${escapeHtml(item.title)}</span></button></td>
        <td title="${escapeHtml(item.project_title)}">${escapeHtml(item.project_title)}</td>
        <td>${statusBadge(item.status)}</td><td>${dateLabel(item.updated_at,true)}</td><td><i data-lucide="chevron-right"></i></td>
      </tr>`).join(""):emptyRow(5,"尚无实验记录。新建记录后可从这里继续工作。");
    $("#active-projects").innerHTML=data.projects?.length?data.projects.slice(0,4).map(item=>`
      <tr data-open-project="${item.id}">
        <td><button class="record-cell workbench-row-link" type="button" title="${escapeHtml(item.title)}"><i data-lucide="folder-kanban"></i><span>${escapeHtml(item.title)}</span></button></td>
        <td title="${escapeHtml(item.objective||"")}">${escapeHtml(item.objective||"—")}</td>
        <td>${item.record_count||0}</td><td>${item.record_count?"继续完善实验记录":"创建第一条实验记录"}</td>
      </tr>`).join(""):emptyRow(4,"尚无项目。建立项目后再添加实验记录。");
    try{const files=await invoke("library.list",{});$("#recent-materials").innerHTML=files.slice(0,3).map(item=>`<button data-view="files"><i data-lucide="file"></i><span><b>${escapeHtml(item.display_name)}</b><small>${dateLabel(item.updated_at,true)}</small></span></button>`).join("")||`<div class="empty-mini"><i data-lucide="files"></i><span>尚无本地资料</span></div>`;}catch(_){$("#recent-materials").innerHTML="";}
    const now=new Date(),monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(now.getDate()-((now.getDay()+6)%7));const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);const isoDay=value=>{const year=value.getFullYear(),month=String(value.getMonth()+1).padStart(2,"0"),day=String(value.getDate()).padStart(2,"0");return `${year}-${month}-${day}`;};
    try{const events=await invoke("calendar.list",{start:isoDay(monday),end:isoDay(sunday)});homeCalendarEvents=new Map(events.map(item=>[String(item.id),item]));}catch(_){homeCalendarEvents.clear();}
    $("#week-row").innerHTML=["一","二","三","四","五","六","日"].map((name,index)=>{const day=new Date(monday);day.setDate(monday.getDate()+index);const key=isoDay(day),items=[...homeCalendarEvents.values()].filter(item=>String(item.date).slice(0,10)===key);return `<button class="day ${day.toDateString()===now.toDateString()?"today":""}" type="button" data-home-calendar-day="${key}" title="查看 ${key} 日程"><span>周${name}</span><b>${day.getDate()}</b>${items.length?`<small class="day-schedule-count">${items.length} 项日程</small><span class="day-schedule-list">${items.slice(0,2).map(item=>`<em data-home-calendar-event="${escapeHtml(item.id)}">${escapeHtml(item.title)}</em>`).join("")}${items.length>2?`<em>+${items.length-2} 项</em>`:""}</span>`:`<small class="day-schedule-count empty">无日程</small>`}</button>`;}).join("");icons();
  }

  async function projects(){
    const searchInput=$("#project-search"),search=searchInput.value.trim();
    const items=await invoke("project.list",{search});
    if(search!==searchInput.value.trim())return;
    projectItems=items;
    if(!search){state.projects=projectItems;R.fillProjectOptions();}
    $("#project-count").textContent=search?`搜索结果 · ${projectItems.length} 个项目`:`共 ${projectItems.length} 个项目`;
    const pageData=paginate(projectItems,projectsPage,projectsPageSize);projectsPage=pageData.page;
    $("#project-list").innerHTML=pageData.items.length?pageData.items.map(item=>{
      const title=escapeHtml(item.title),objective=escapeHtml(item.objective||"");
      return `<tr>
        <td class="check-column"><input type="checkbox" data-select-project="${item.id}" aria-label="选择 ${title}"></td>
        <td data-open-project="${item.id}"><button class="record-cell workbench-row-link" type="button" title="${title}"><i data-lucide="folder-kanban"></i><span><b>${title}</b>${item.code?`<small>${escapeHtml(item.code)}</small>`:""}</span></button></td>
        <td data-open-project="${item.id}" title="${objective}">${objective||"—"}</td>
        <td data-open-project="${item.id}">${statusBadge(item.status)}</td>
        <td data-open-project="${item.id}">${item.record_count||0}</td>
        <td data-open-project="${item.id}">${dateLabel(item.updated_at,true)}</td>
      </tr>`;
    }).join(""):`<tr class="empty-row"><td colspan="6"><div class="empty-state">
      <i data-lucide="${search?'search-x':'folder-kanban'}"></i>
      <strong>${search?'没有匹配的项目':'还没有项目'}</strong>
      <p>${search?'试试项目编号或研究目标中的关键词。':'新建项目后，可关联实验记录、文件与任务。'}</p>
    </div></td></tr>`;
    renderPagination($("#project-pagination"),pageData,page=>{projectsPage=page;projects();},size=>{projectsPageSize=size;projectsPage=1;projects();});updateProjectSelection();icons();
  }
  function updateProjectSelection(){
    const bar=$("#project-bulk-bar"),selectPage=$("#project-select-page"),visible=$$('[data-select-project]');
    let checked=0;
    for(const box of visible){
      box.checked=projectSelection.has(Number(box.dataset.selectProject));
      box.closest("tr").classList.toggle("selected",box.checked);
      if(box.checked)checked++;
    }
    bar.hidden=!projectSelection.size;
    bar.querySelector("[data-selected-count]").textContent=projectSelection.size;
    selectPage.checked=visible.length>0&&checked===visible.length;
    selectPage.indeterminate=checked>0&&checked<visible.length;
    selectPage.disabled=visible.length===0;
  }

  function projectViewState(id=state.currentProject.id){
    if(!projectViewStates.has(id))projectViewStates.set(id,{section:"overview",resources:new Map()});
    return projectViewStates.get(id);
  }

  function projectResourceState(section,id){
    const {resources}=projectViewState(id);
    if(!resources.has(section))resources.set(section,{page:1,pageSize:20,search:"",selection:new Set()});
    return resources.get(section);
  }

  function projectRecordOrigin(){
    if(state.view!=="project-workbench"||!state.currentProject)return;
    const {id}=state.currentProject;
    const {section}=projectViewState(id);
    const origin={id,section,scrollTop:$("#workspace").scrollTop};
    if(section!=="overview"){
      const {page,pageSize,search}=projectResourceState(section,id);
      origin.list={page,pageSize,search};
    }
    return origin;
  }

  async function projectWorkbench(params){
    const id=Number(params.id||state.currentProject?.id);if(!id)return navigate("projects");
    const freshProjects=await invoke("project.list",{}),project=freshProjects.find(x=>x.id===id);if(!project)return navigate("projects");state.projects=freshProjects;R.fillProjectOptions();
    state.currentProject=project;
    $("#project-workbench-title").textContent=project.title;
    const codeNode=$("#project-workbench-code");
    codeNode.textContent=project.code||"";
    codeNode.hidden=!project.code;
    $("#project-workbench-status").innerHTML=statusBadge(project.status);
    setAssistantContext();await renderProjectSection(projectViewState(id).section);icons();
  }

  async function renderProjectSection(section){
    if(!state.currentProject)return;
    const {id}=state.currentProject,projectState=projectViewState(id);
    projectState.section=section;
    $$('[data-project-section]').forEach(tab=>{
      const active=tab.dataset.projectSection===section;
      tab.classList.toggle("active",active);
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
    });
    const node=$("#project-workbench-content"),labels={overview:"项目概览",records:"项目实验记录",literature:"项目文献",notes:"项目笔记",files:"项目文件",tasks:"项目任务",weekly:"项目周报"};
    const records=await invoke("record.list",{project_id:id});
    if(state.view!=="project-workbench"||state.currentProject.id!==id||projectState.section!==section)return;
    if(section==="overview"){
      const metrics=[["实验记录",records.length],["进行中",records.filter(item=>item.status==="in_progress").length],["已完成",records.filter(item=>item.status==="completed").length]];
      node.innerHTML=`<div class="workbench-grid">
        <section class="panel project-brief"><header><h2>研究目标</h2></header><p>${escapeHtml(state.currentProject.objective||"尚未填写研究目标。")}</p></section>
        <section class="panel project-progress"><header><h2>实验进度</h2></header><div class="metric-row">${metrics.map(([label,value])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join("")}</div></section>
        <section class="panel wide project-recent-records">
          <header><h2>最近实验记录</h2><button class="text-button" type="button" data-project-view-records>查看全部记录<i data-lucide="chevron-right"></i></button></header>
          <div class="table-wrap"><table aria-label="最近实验记录">
            <thead><tr><th scope="col">记录标题 / 编号</th><th scope="col">状态</th><th scope="col">实验日期</th><th scope="col">最近更新</th></tr></thead>
            <tbody>${records.slice(0,8).map(item=>{
              const title=escapeHtml(item.title);
              return `<tr data-open-record="${item.id}"><td><button class="record-cell workbench-row-link" type="button" title="${title}"><i data-lucide="flask-conical"></i><span><b>${title}</b><small>${escapeHtml(item.record_code||"")}</small></span></button></td><td>${statusBadge(item.status)}</td><td>${dateLabel(item.experiment_date)}</td><td>${dateLabel(item.updated_at,true)}</td></tr>`;
            }).join("")||emptyRow(4,"该项目还没有实验记录。")}</tbody>
          </table></div>
        </section>
      </div>`;
      icons();return;
    }
    let items=[],add="";if(section==="records"){items=records;add=`<button class="button primary" data-open="record-dialog"><i data-lucide="plus"></i>新建实验记录</button>`;}if(section==="literature"){items=await invoke("literature.list",{project_id:id});add=`<button class="button" data-project-add="literature"><i data-lucide="library"></i>从总文献库添加</button><button class="button primary" data-open="literature-dialog"><i data-lucide="plus"></i>导入新文献</button>`;}if(section==="notes"){items=await invoke("note.list",{project_id:id});add=`<button class="button" data-project-add="notes"><i data-lucide="notebook-tabs"></i>从总笔记库添加</button><button class="button primary" data-project-new-note><i data-lucide="plus"></i>新建笔记</button>`;}if(section==="files"){items=await invoke("library.list",{project_id:id, group_directories:true});add=`<button class="button primary" id="project-import-file"><i data-lucide="file-plus-2"></i>导入文件</button>`;}if(section==="tasks"){items=await invoke("task.list",{scope:"all",project_id:id});add=`<button class="button primary" data-open="task-dialog"><i data-lucide="plus"></i>新建任务</button>`;}if(section==="weekly"){items=await invoke("weekly.list",{project_id:id});add=`<button class="button primary" data-project-upload-weekly><i data-lucide="upload"></i>上传周总结</button>`;}
    const local=projectResourceState(section,id);const query=local.search.toLowerCase(),filtered=items.filter(item=>!query||JSON.stringify(item).toLowerCase().includes(query)),page=paginate(filtered,local.page,local.pageSize);local.page=page.page;const columns=page.items.map(item=>projectResourceRow(section,item,local.selection.has(item.id))).join("");node.innerHTML=`<div class="project-section-head"><div><h2>${labels[section]}</h2><p class="muted">${filtered.length} 项 · 仅显示当前项目内容</p></div>${add}</div><div class="query-toolbar"><label class="grow"><span>查询</span><div><i data-lucide="search"></i><input data-project-resource-search type="search" value="${escapeHtml(local.search)}" placeholder="输入名称或关键词"></div></label><button class="button primary" data-project-resource-query>查询</button></div><section class="panel project-resource-list">${columns||`<div class="empty-state"><p>当前项目尚无${labels[section].replace("项目","")}。</p></div>`}</section><footer class="list-pagination" id="project-resource-pagination"></footer>`;renderPagination($("#project-resource-pagination"),page,value=>{local.page=value;renderProjectSection(section);},value=>{local.pageSize=value;local.page=1;renderProjectSection(section);});icons();
  }
  function projectResourceRow(section,item,selected){let subtitle="",middle="",tail="";if(section==="records"){subtitle=item.record_code;middle=statusBadge(item.status);tail=dateLabel(item.experiment_date);}if(section==="literature"){subtitle=(item.authors||[]).join("、")||item.journal||"";middle=statusBadge(item.read_status);tail=item.year||"—";}if(section==="notes"){subtitle=item.excerpt||"";middle=escapeHtml(item.kind);tail=dateLabel(item.updated_at,true);}if(section==="files"){subtitle=item.path||"";middle=escapeHtml(item.kind);tail=R.formatBytes(item.size_bytes);}if(section==="tasks"){subtitle=item.notes||"";middle=statusBadge(item.status);tail=dateLabel(item.deadline);}if(section==="weekly"){subtitle=item.summary||"";middle=statusBadge(item.status);tail=dateLabel(item.report_date);}return `<div class="project-resource-row" data-project-resource-open="${section}" data-resource-id="${item.id}"><input type="checkbox" data-project-resource-select="${item.id}" ${selected?"checked":""}><span><b>${escapeHtml(item.title||item.display_name)}</b><small>${escapeHtml(subtitle)}</small></span><span>${middle}</span><span>${tail}</span><button class="icon-button row-menu-button" title="打开详情" aria-label="打开 ${escapeHtml(item.title||item.display_name)}"><i data-lucide="arrow-up-right"></i></button></div>`;}

  async function openProjectPicker(type){projectPicker.type=type;projectPicker.page=1;projectPicker.search="";projectPicker.selection.clear();projectPicker.items=await invoke(type==="literature"?"literature.list":"note.list",{});let dialog=$("#project-resource-picker");if(!dialog){dialog=document.createElement("dialog");dialog.id="project-resource-picker";document.body.append(dialog);dialog.addEventListener("close",()=>{dialog._trigger?.focus?.();});}dialog._trigger=document.activeElement;renderProjectPicker();dialog.showModal();}
  function renderProjectPicker(){const dialog=$("#project-resource-picker"),items=projectPicker.items.filter(item=>!projectPicker.search||JSON.stringify(item).toLowerCase().includes(projectPicker.search.toLowerCase())),page=paginate(items,projectPicker.page,projectPicker.pageSize);projectPicker.page=page.page;const pageSelected=page.items.length&&page.items.every(item=>projectPicker.selection.has(item.id));dialog.innerHTML=`<form method="dialog" class="resource-picker"><header><div><h2>从总${projectPicker.type==="literature"?"文献":"笔记"}库添加</h2><p>选择后关联到 ${escapeHtml(state.currentProject.title)}</p></div><button class="icon-button" value="cancel"><i data-lucide="x"></i></button></header><div class="query-toolbar"><label class="grow"><span>查询</span><div><i data-lucide="search"></i><input data-picker-search value="${escapeHtml(projectPicker.search)}" placeholder="输入标题或关键词"></div></label><button class="button" type="button" data-picker-query>查询</button></div><div class="picker-select-toolbar"><label><input type="checkbox" data-picker-select-page ${pageSelected?"checked":""}>全选当前页</label><button class="text-button" type="button" data-picker-select-filtered>选择全部查询结果（${items.length}）</button><span>已选择 ${projectPicker.selection.size} 项</span></div><div class="picker-list">${page.items.map(item=>`<label><input type="checkbox" data-picker-select="${item.id}" ${projectPicker.selection.has(item.id)?"checked":""}><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.excerpt||(item.authors||[]).join("、")||item.journal||"")}</small></span></label>`).join("")||`<div class="empty-state"><p>没有匹配内容</p></div>`}</div><footer class="list-pagination" id="picker-pagination"></footer><footer><span>已选择 ${projectPicker.selection.size} 项</span><button class="button" value="cancel">取消</button><button class="button primary" type="button" data-picker-apply>添加到项目</button></footer></form>`;renderPagination($("#picker-pagination"),page,value=>{projectPicker.page=value;renderProjectPicker();},value=>{projectPicker.pageSize=value;projectPicker.page=1;renderProjectPicker();});icons();}
  async function applyProjectPicker(){if(!projectPicker.selection.size)return toast("请至少选择一项");const ids=[...projectPicker.selection];if(projectPicker.type==="literature")await invoke("literature.bulk",{ids,action:"project",value:state.currentProject.id});else await invoke("note.bulk",{ids,action:"project",value:state.currentProject.id});$("#project-resource-picker").close();await renderProjectSection(projectPicker.type);toast(`已添加 ${ids.length} 项`);}

  async function records(params = {}){
    if (params.status && !state.history[state.historyIndex]?.ui) {
      for (const id of ["record-search", "record-project-filter", "record-date-start", "record-date-end"]) {
        document.getElementById(id).value = "";
      }
      $("#record-status-filter").value = params.status;
      recordSelection.clear();
      recordsPage = 1;
    }
    const detail=$("#record-inline-detail");if(detail)detail.hidden=true;
    const query=$("#record-search").value.trim(),projectId=$("#record-project-filter").value,status=$("#record-status-filter").value,start=$("#record-date-start").value,end=$("#record-date-end").value;const result=await invoke("record.list",{pagination:true,page:recordsPage,page_size:recordsPageSize,search:query,project_id:projectId||null,status,date_start:start,date_end:end});recordItems=result.items;recordItems.serverPagination=result.pagination;const pageData=paginate(recordItems,recordsPage,recordsPageSize);recordsPage=pageData.page;state.records=recordItems;
    const filtered=Boolean(query||projectId||status||start||end);
    $("#record-list-count").textContent=filtered?`筛选结果 · ${pageData.total} 条`:`共 ${pageData.total} 条记录`;
    $("#record-list").innerHTML=pageData.items.length?pageData.items.map(item=>{
      const selected=recordSelection.has(item.id),title=escapeHtml(item.title),project=escapeHtml(item.project_title),executor=escapeHtml(item.executor_snapshot||"—");
      return `<tr data-record-row="${item.id}" class="${selected?'selected':''}">
        <td class="check-column"><input type="checkbox" data-select-record="${item.id}" aria-label="选择 ${title}" ${selected?'checked':''}></td>
        <td data-open-record="${item.id}"><button class="record-cell workbench-row-link" type="button" title="${title}"><i data-lucide="flask-conical"></i><span><b>${title}</b><small>${escapeHtml(item.record_code)}</small></span></button></td>
        <td title="${project}">${project}</td><td>${dateLabel(item.experiment_date)}</td><td>${statusBadge(item.status)}</td>
        <td title="${executor}">${executor}</td><td>${dateLabel(item.updated_at,true)}</td>
        <td><button class="icon-button row-menu-button" type="button" data-record-menu="${item.id}" aria-label="${title}的更多操作" title="更多操作"><i data-lucide="ellipsis"></i></button></td>
      </tr>`;
    }).join(""):`<tr class="empty-row"><td colspan="8"><div class="empty-state">
      <i data-lucide="${filtered?'search-x':'flask-conical'}"></i>
      <strong>${filtered?'没有匹配的实验记录':'还没有实验记录'}</strong>
      <p>${filtered?'尝试更换关键词或调整筛选条件。':'创建一条草稿，开始记录本次实验。'}</p>
    </div></td></tr>`;
    renderPagination($("#record-pagination"),pageData,page=>{recordsPage=page;records();},size=>{recordsPageSize=size;recordsPage=1;records();});
    updateRecordSelection();icons();
  }
  function updateRecordSelection(){
    const bar=$("#record-bulk-bar"),selectPage=$("#record-select-page"),visible=$$('[data-select-record]');
    const checked=visible.filter(box=>box.checked).length;
    bar.hidden=!recordSelection.size;
    bar.querySelector('[data-selected-count]').textContent=recordSelection.size;
    selectPage.checked=visible.length>0&&checked===visible.length;
    selectPage.indeterminate=checked>0&&checked<visible.length;
    selectPage.disabled=visible.length===0;
  }

  function renderSteps(steps){$("#step-list").innerHTML=steps.map((step,index)=>`<div class="step-row" data-step><span class="step-number">${String(index+1).padStart(2,"0")}</span><input name="step-title" maxlength="180" value="${escapeHtml(step.title||"")}" placeholder="步骤标题"><textarea name="step-instruction" rows="2" placeholder="操作说明">${escapeHtml(step.instruction||"")}</textarea><input type="hidden" name="step-id" value="${step.id||""}"><input type="hidden" name="step-duration" value="${step.planned_duration_minutes||""}"><input type="hidden" name="step-checkpoint" value="${escapeHtml(step.checkpoint||"")}"><input type="hidden" name="step-risk" value="${escapeHtml(step.risk||"")}"><input type="hidden" name="step-done" value="${step.is_done?"true":"false"}"><input type="hidden" name="step-deviation" value="${escapeHtml(step.actual_deviation||"")}"><button class="icon-button remove-step" type="button" title="删除步骤"><i data-lucide="trash-2"></i></button></div>`).join("");icons();}
  let revisionMode=false,saveSource="manual",pendingRecordSave=null;
  const recordHead=$(".record-head"),workspace=$("#workspace"),recordMore=$("#record-more");
  const recordChapters=$$("[data-record-chapter]").map(button=>({
    button,section:document.getElementById(button.dataset.recordChapter),
  }));
  const saveTimeFormat=new Intl.DateTimeFormat("zh-CN",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"});

  function recordHeaderInset(){
    return recordHead.offsetHeight+Number.parseFloat(getComputedStyle(recordHead).top);
  }

  function recordScrollInset(){
    return recordHeaderInset()+Number.parseFloat(getComputedStyle(workspace).paddingTop);
  }

  function updateActiveChapter(){
    if(state.view!=="record-edit"||recordInlineDetail.hidden)return;
    const cutoff=workspace.getBoundingClientRect().top+recordScrollInset()+16;
    const atEnd=workspace.scrollTop>0&&workspace.scrollTop+workspace.clientHeight>=workspace.scrollHeight-2;
    const active=atEnd?recordChapters.at(-1):recordChapters.findLast(chapter=>chapter.section.getBoundingClientRect().top<=cutoff)||recordChapters[0];
    for(const chapter of recordChapters){
      if(chapter===active)chapter.button.setAttribute("aria-current","location");
      else chapter.button.removeAttribute("aria-current");
    }
  }

  for(const {button,section} of recordChapters){
    button.addEventListener("click",()=>{
      const top=workspace.scrollTop+section.getBoundingClientRect().top-workspace.getBoundingClientRect().top;
      $("h2",section).focus({preventScroll:true});
      workspace.scrollTo({top:top-recordScrollInset()-12});
      updateActiveChapter();
    });
  }
  workspace.addEventListener("scroll",updateActiveChapter,{passive:true});
  new ResizeObserver(()=>{
    if(recordInlineDetail.hidden||!recordHead.offsetHeight)return;
    recordInlineDetail.style.setProperty("--record-sticky-offset",`${recordHeaderInset()}px`);
    updateActiveChapter();
  }).observe(recordHead);

  const recordEditor=window.RLabRecordEditor.createRecordEditor({
    save:(payload,version)=>invoke(revisionMode?"record.revise":"record.update",payload,version),
    onChange:snapshot=>{
      state.dirty=snapshot.dirty;
      if(!snapshot.record)return;
      state.currentRecord=snapshot.record;
      const heading=$("#record-editor-title");
      heading.textContent=heading.title=snapshot.draft?.title||snapshot.record.title;
      const locked=snapshot.record.is_finalized&&!revisionMode;
      setSaveState(locked?"locked":snapshot.status,snapshot.error?.message,snapshot.record.updated_at);
    }
  });
  function lockRecordEditor(){
    const finalized=Boolean(state.currentRecord?.is_finalized),locked=finalized&&!revisionMode;
    $$("input,textarea,select,button",$("#record-form")).forEach(node=>node.disabled=locked);
    $("#save-record").hidden=locked;
    $("#finalize-record").hidden=finalized;
    $("#revise-record").hidden=!locked;
    $("#cancel-record-revision").hidden=!revisionMode;
    const {status,dirty,error,record}=recordEditor.snapshot();
    const mode=locked?"locked":revisionMode&&!dirty?"revision":status;
    setSaveState(mode,error?.message,record?.updated_at);
  }
  async function openRecord(params){
    const id=Number(params.id||state.currentRecord?.id);if(!id)return navigate("records");const record=await invoke("record.get",{id});state.currentRecord=record;state.dirty=false;
    if(!$("#record-list")?.children.length)await records();
    const detail=$("#record-inline-detail");if(detail)detail.hidden=false;
    clearTimeout(state.saveTimer);revisionMode=false;recordEditor.open(record);
    let returnLabel="记录列表";
    if(params.projectOrigin)returnLabel=params.projectOrigin.section==="overview"?"返回项目概览":"返回项目记录";
    if(Number.isInteger(params.searchOrigin))returnLabel="返回搜索结果";
    const backButton=$("#record-inline-close");
    backButton.querySelector("span").textContent=returnLabel;
    backButton.setAttribute("aria-label",returnLabel);
    backButton.title=returnLabel;
    const projectPath=$("#record-project-path");
    projectPath.textContent=record.project_title||"实验记录";
    projectPath.title=projectPath.textContent;
    $("#record-editor-title").textContent=record.title;$("#record-code").textContent=record.record_code;const form=$("#record-form");fields.forEach(name=>{if(form.elements[name])form.elements[name].value=record[name]??"";});renderSteps(record.steps||[]);lockRecordEditor();
    recordMore.open=false;
    updateActiveChapter();
    setAssistantContext();icons();
  }

  async function closeRecord(){
    const {projectOrigin,searchOrigin}=state.params;
    const recordId=state.currentRecord?.id;
    if(!await saveRecord()||state.view!=="record-edit"||state.currentRecord?.id!==recordId)return;

    if(Number.isInteger(searchOrigin)&&state.history[searchOrigin]?.view==="search"){
      if(!await R.moveHistory(searchOrigin-state.historyIndex))return;
    }else if(projectOrigin){
      const {id,section,list,scrollTop}=projectOrigin;
      projectViewState(id).section=section;
      if(list)Object.assign(projectResourceState(section,id),list);
      if(!await navigate("project-workbench",{id}))return;
      if(state.view==="project-workbench"&&state.currentProject?.id===id)$("#workspace").scrollTop=scrollTop;
    }else if(!await navigate("records"))return;

    if(state.view!=="record-edit"&&state.currentRecord?.id===recordId){
      recordEditor.detach();
      $("#record-inline-detail").hidden=true;
      state.currentRecord=null;
      setAssistantContext();
    }
  }

  function collectRecord(){const payload={id:state.currentRecord.id};new FormData($("#record-form")).forEach((value,key)=>payload[key]=value);payload.steps=$$("[data-step]",$("#record-form")).map(row=>({id:Number($("[name=step-id]",row)?.value)||null,title:$("[name=step-title]",row).value,instruction:$("[name=step-instruction]",row).value,planned_duration_minutes:Number($("[name=step-duration]",row)?.value)||null,checkpoint:$("[name=step-checkpoint]",row)?.value||"",risk:$("[name=step-risk]",row)?.value||"",is_done:$("[name=step-done]",row)?.value==="true",actual_deviation:$("[name=step-deviation]",row)?.value||""}));return payload;}
  function savedRecordLabel(updatedAt){
    if(!updatedAt)return "已保存";
    const time=new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(updatedAt)?updatedAt:`${updatedAt}Z`);
    if(Number.isNaN(time.getTime()))return "已保存";
    const label=time.toDateString()===new Date().toDateString()?saveTimeFormat.format(time):dateLabel(time,true);
    return `已保存于 ${label}`;
  }

  function setSaveState(mode,message="",updatedAt){
    const labels={
      saving:revisionMode?"正在提交修订…":saveSource==="auto"?"正在自动保存…":"正在保存…",
      dirty:revisionMode?"修订待提交":"等待自动保存",
      revision:"修订模式 · 修改后提交",
      saved:savedRecordLabel(updatedAt),
      locked:"已定稿 · 原文已锁定",
      error:revisionMode?"提交修订失败":"保存失败",
    };
    const node=$("#save-state"),error=$("#record-save-error"),save=$("#save-record");
    node.className=`save-state ${mode}`;
    if(node.textContent!==labels[mode])node.textContent=labels[mode]||"";
    error.hidden=mode!=="error";
    error.textContent=error.hidden?"":[message,"输入已保留，请重试。"].filter(Boolean).join(" ");
    if(error.hidden)save.removeAttribute("aria-describedby");
    else save.setAttribute("aria-describedby",error.id);
    $("#reload-record").hidden=mode!=="error";
    save.disabled=!["dirty","error"].includes(mode);
    $("span",save).textContent=revisionMode?(mode==="error"?"重试提交":"提交修订"):(mode==="error"?"重试保存":"立即保存");
  }

  function saveRecord(source="manual"){
    clearTimeout(state.saveTimer);
    if(pendingRecordSave)return pendingRecordSave;
    if(!recordEditor.snapshot().dirty)return Promise.resolve(true);
    saveSource=source;
    pendingRecordSave=(async()=>{
      if(revisionMode&&!await R.confirmAction("提交修订","保存本次更正并保留原记录和修订历史？"))return false;
      const saved=await recordEditor.flush();
      if(saved&&revisionMode){revisionMode=false;lockRecordEditor();}
      return saved;
    })().finally(()=>{pendingRecordSave=null;});
    return pendingRecordSave;
  }
  function markDirty(){
    if(!state.currentRecord||(state.currentRecord.is_finalized&&!revisionMode))return;
    recordEditor.edit(collectRecord());clearTimeout(state.saveTimer);
    if(!revisionMode)state.saveTimer=setTimeout(()=>saveRecord("auto"),900);
  }

  async function recordFiles(params) {
    const id = Number(params.id || state.currentRecord?.id);
    if (!id) return navigate("records");
    if (state.currentRecord?.id !== id) state.currentRecord = await invoke("record.get", {id});
    $("#record-files-title").textContent = state.currentRecord.title;
    const items = await invoke("library.list", {record_id: id, group_directories: true});
    $("#record-file-list").innerHTML = items.length ? items.map(item => `<tr>
      <td title="${escapeHtml(item.display_name)}">${escapeHtml(item.display_name)}</td>
      <td>${item.kind === "directory" ? "文件夹" : escapeHtml(item.kind)}</td>
      <td>${({managed:"托管副本", external:"外部链接", zotero:"Zotero"})[item.storage_mode] || escapeHtml(item.storage_mode)}</td>
      <td>${statusBadge(item.link_status)}</td><td>${item.kind === "directory" ? "—" : R.formatBytes(item.size_bytes)}</td>
      <td>${dateLabel(item.updated_at,true)}</td>
      <td><div class="row-actions"><button type="button" class="icon-button" data-open-library-directory="${item.id}" title="打开文件夹" aria-label="打开文件夹 ${escapeHtml(item.display_name)}"><i data-lucide="folder-open"></i></button></div></td>
    </tr>`).join("") : emptyRow(7, "尚未关联文件。可导入文件或文件夹。");
    icons();
  }
  async function recordRead(params){const id=Number(params.id||state.currentRecord?.id);if(!id)return navigate("records");const r=await invoke("record.get",{id});state.currentRecord=r;$("#record-read-title").textContent=r.title;const sections=[["实验目的",r.objective],["背景与假设",[r.background,r.hypothesis].filter(Boolean).join("\n")],["实验设计",r.design],["材料与条件",r.materials_conditions],["实验步骤",(r.steps||[]).map((s,i)=>`${i+1}. ${s.title}\n${s.instruction}`).join("\n\n")],["预期结果",r.expected_result],["实际过程",r.actual_process_summary],["实际结果",r.actual_result],["分析与结论",[r.analysis,r.conclusion].filter(Boolean).join("\n")],["下一步",r.next_steps]];$("#record-reading-surface").innerHTML=`<header><p>${escapeHtml(r.record_code)} · ${escapeHtml(r.project_title)} · ${dateLabel(r.experiment_date)}</p><h1>${escapeHtml(r.title)}</h1></header>${sections.map(x=>`<section><h2>${x[0]}</h2><p>${escapeHtml(x[1]||"未填写").replaceAll("\n","<br>")}</p></section>`).join("")}`;}
  async function recordHistory(params){const id=Number(params.id||state.currentRecord?.id);if(!id)return navigate("records");const r=await invoke("record.get",{id});state.currentRecord=r;const revisions=r.revisions||[];$("#record-history-list").innerHTML=revisions.length?revisions.map(item=>`<article><span class="timeline-dot"></span><div><h3>${escapeHtml(item.reason)}</h3><p>${escapeHtml(item.scope)} · ${dateLabel(item.created_at,true)}</p></div><button class="button compact" data-revision-id="${item.id}" type="button">查看差异</button></article>`).join(""):`<div class="empty-state"><i data-lucide="history"></i><p>尚无修订历史。第一次保存后会形成修订。</p></div>`;icons();}

  function exportQuery(){return {pagination:true,page:exportPage,page_size:exportPageSize,search:$("#export-search").value.trim(),project_id:$("#export-project-filter").value||null,status:$("#export-status-filter").value||null,date_start:$("#export-date-start").value,date_end:$("#export-date-end").value};}
  function updateExportSelection(){const bar=$("#export-selection-count"),target=$("#export-target-count"),visible=$$('[data-export-select]');if(bar)bar.textContent=`已选 ${exportSelection.size} 条`;if(target)target.textContent=exportSelection.size?`将导出 ${exportSelection.size} 条记录`:`未选择记录`;const pageBox=$("#export-select-page");if(pageBox)pageBox.checked=visible.length>0&&visible.every(box=>box.checked);$("#export-count").textContent=`${exportItems.serverPagination?.total??exportItems.length} 条记录`;}
  async function recordExport(){
    R.fillProjectOptions();const result=await invoke("record.list",exportQuery());exportItems=result.items||[];exportItems.serverPagination=result.pagination;
    const pageData=paginate(exportItems,exportPage,exportPageSize);exportPage=pageData.page;
    $("#export-record-list").innerHTML=pageData.items.length?pageData.items.map(item=>`<label class="check-row ${exportSelection.has(item.id)?"selected":""}"><input type="checkbox" data-export-select="${item.id}" ${exportSelection.has(item.id)?"checked":""}><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.record_code)} · ${escapeHtml(item.project_title)} · ${dateLabel(item.experiment_date)}</small></span><em>${statusBadge(item.status)}</em></label>`).join(""):`<div class="empty-state"><p>没有匹配的实验记录</p></div>`;
    renderPagination($("#export-pagination"),pageData,page=>{exportPage=page;recordExport();},size=>{exportPageSize=size;exportPage=1;recordExport();});updateExportSelection();
    const first=[...exportSelection][0];if(first)selectExportRecord(first);else {$("#export-preview-title").textContent="选择一条实验记录";$("#export-preview-body").innerHTML=`<div class="empty-state"><p>勾选记录后查看导出摘要。</p></div>`;}
  }
  async function selectExportRecord(id){selectedExportId=Number(id);const r=await invoke("record.get",{id:selectedExportId});$("#export-preview-title").textContent=r.title;$("#export-preview-body").innerHTML=`<dl class="preview-summary"><div><dt>记录编号</dt><dd>${escapeHtml(r.record_code)}</dd></div><div><dt>所属项目</dt><dd>${escapeHtml(r.project_title)}</dd></div><div><dt>实验日期</dt><dd>${dateLabel(r.experiment_date)}</dd></div><div><dt>步骤</dt><dd>${r.steps?.length||0} 条</dd></div><div><dt>结论</dt><dd>${escapeHtml(r.conclusion||"未填写")}</dd></div></dl>`;}
  async function exportSelected(){const ids=[...exportSelection];if(!ids.length)return toast("请先选择实验记录");const extension=$("#export-format").value;const paths=await nativeDialog("dialog.select_directory",{});if(!paths.length)return;try{const result=await invoke("record.export.batch",{ids,directory:paths[0],format:extension});$("#export-result").textContent=`已导出 ${result.count} 条，共 ${R.formatBytes(result.size_bytes)}`;toast(`已批量导出 ${result.count} 条实验记录`);}catch(error){toast(error.message);}}

  const singleExportDialog=$("#single-record-export-dialog");
  const singleExportForm=$("#single-record-export-form");
  const singleExportSubmit=$("#single-record-export-submit");
  const singleExportClose=$("#single-record-export-close");
  const singleExportOpen=$("#single-record-export-open");
  const singleExportResult=$("#single-record-export-result");
  const singleExportError=$(".form-error",singleExportForm);
  singleExportForm.elements.format.replaceChildren(...Array.from($("#export-format").options,option=>option.cloneNode(true)));

  async function openSingleRecordExport(){
    const {view,currentRecord}=state;
    if(!currentRecord||singleExportDialog.open)return;
    if(view==="record-edit"&&state.dirty&&!await saveRecord())return;
    if(state.view!==view||state.currentRecord?.id!==currentRecord.id||singleExportDialog.open)return;

    const {id,title,record_code,project_title}=state.currentRecord;
    singleExportDialog.dataset.recordId=id;
    delete singleExportOpen.dataset.directory;
    singleExportForm.reset();
    $("#single-record-export-title").textContent=title;
    $("#single-record-export-context").textContent=[project_title,record_code].filter(Boolean).join(" · ");
    $("#single-record-export-format-field").hidden=false;
    singleExportSubmit.hidden=false;
    singleExportResult.hidden=true;
    singleExportError.hidden=true;
    singleExportOpen.hidden=true;
    singleExportClose.textContent="取消";
    openDialog(singleExportDialog.id);
  }

  async function submitSingleRecordExport(event){
    event.preventDefault();
    if(singleExportSubmit.disabled||singleExportSubmit.hidden)return;

    const id=Number(singleExportDialog.dataset.recordId);
    const format=singleExportForm.elements.format;
    const selectedFormat=format.value;
    singleExportSubmit.disabled=singleExportClose.disabled=format.disabled=true;
    singleExportError.hidden=true;
    try{
      const [directory]=await invoke("dialog.select_directory",{});
      if(!directory)return;
      singleExportSubmit.textContent="正在导出…";
      const {items}=await invoke("record.export.batch",{ids:[id],directory,format:selectedFormat});
      const filename=items[0].path.split(/[\\/]/).pop();
      singleExportResult.hidden=false;
      singleExportResult.textContent=`已导出 ${filename}`;
      singleExportOpen.dataset.directory=directory;
      singleExportOpen.hidden=false;
      singleExportClose.textContent="关闭";
      $("#single-record-export-format-field").hidden=true;
      singleExportSubmit.hidden=true;
      singleExportOpen.focus();
    }catch(error){
      singleExportError.hidden=false;
      singleExportError.textContent=error.message;
    }finally{
      singleExportSubmit.textContent="选择文件夹并导出";
      singleExportSubmit.disabled=singleExportClose.disabled=format.disabled=false;
    }
  }

  $$("[data-export-current-record]").forEach(button=>button.addEventListener("click",openSingleRecordExport));
  singleExportForm.addEventListener("submit",submitSingleRecordExport);
  singleExportDialog.addEventListener("cancel",event=>{if(singleExportSubmit.disabled)event.preventDefault();});
  singleExportClose.addEventListener("click",()=>singleExportDialog.close());
  singleExportOpen.addEventListener("click",async()=>{
    try{await invoke("shell.open_path",{path:singleExportOpen.dataset.directory});}
    catch(error){toast(error.message);}
  });

  function prepareProjectDialog(project){const form=$("#project-form"),editing=Boolean(project);form.elements.id.value=editing?project.id:"";form.elements.row_version.value=editing?project.row_version:"";form.elements.title.value=editing?project.title:"";form.elements.code.value=editing?project.code||"":"";form.elements.status.value=editing?project.status||"active":"active";form.elements.objective.value=editing?project.objective||"":"";$("#project-dialog-title").textContent=editing?"编辑项目":"新建项目";$("#project-dialog-submit").textContent=editing?"保存项目":"创建项目";$(".form-error",form).textContent="";if(!editing)form.elements.title.focus();}
  async function submitProject(event){event.preventDefault();const form=event.currentTarget;const payload=Object.fromEntries(new FormData(form)),id=Number(payload.id)||null;try{const saved=id?await invoke("project.update",payload,Number(payload.row_version)):await invoke("project.create",payload);form.closest("dialog").close();prepareProjectDialog(null);await R.loadInitial();
    if (!id && $("#record-dialog").open) {
      $("#create-record-form").elements.project_id.value = saved.id;
      $("#record-add-project").hidden = true;
      toast("所属项目已创建");
      return;
    }
    if(id){state.currentProject=saved;await navigate("project-workbench",{id:saved.id});toast("项目已更新");}else{await navigate("project-workbench",{id:saved.id});toast("项目已创建，可添加第一条实验记录");}}catch(error){$(".form-error",form).textContent=error.message;}}
  async function submitRecord(event){
    event.preventDefault();
    const form=event.currentTarget,origin=projectRecordOrigin();
    const errorMessage=$(".form-error",form);
    errorMessage.textContent="";
    try{
      const record=await invoke("record.create",Object.fromEntries(new FormData(form)));
      form.closest("dialog").close();
      form.reset();
      await R.loadInitial();
      const projectOrigin=origin?.id===record.project_id?origin:undefined;
      await navigate("record-edit",{id:record.id,projectOrigin});
      toast("实验记录草稿已创建");
    }catch(error){errorMessage.textContent=error.message;}
  }
  async function openProjectResource(section,id){if(section==="records")return navigate("record-edit",{id,projectOrigin:projectRecordOrigin()});if(section==="literature")return navigate("literature",{id});if(section==="notes")return navigate("notes",{id});if(section==="files")return navigate("files",{id});if(section==="tasks")return navigate("tasks",{id});if(section==="weekly")return navigate("weekly-library",{id});}

  document.addEventListener("click",async event=>{
    const revision=event.target.closest("[data-revision-id]");
    if(revision){
      try{
        const data=await invoke("record.revision.get",{id:Number(revision.dataset.revisionId),record_id:state.currentRecord.id});
        let dialog=$("#revision-diff-dialog");
        if(!dialog){dialog=document.createElement("dialog");dialog.id="revision-diff-dialog";document.body.append(dialog);}
        const keys=[...new Set([...Object.keys(data.before),...Object.keys(data.after)])].filter(key=>key!=="revisions"&&JSON.stringify(data.before[key])!==JSON.stringify(data.after[key]));
        const changes=Object.fromEntries(keys.map(key=>[key,{修改前:data.before[key],修改后:data.after[key]}]));
        dialog.innerHTML=`<form method="dialog"><header><h2>${escapeHtml(data.reason)}</h2></header><pre class="revision-diff">${escapeHtml(JSON.stringify(changes,null,2))}</pre><footer><button class="button" value="cancel">关闭</button></footer></form>`;
        openDialog("revision-diff-dialog");
      }catch(error){toast(error.message);}return;
    }
    const homeDay=event.target.closest("[data-home-calendar-day]");if(homeDay){await navigate("calendar",{date:homeDay.dataset.homeCalendarDay});return;}
    const homeEvent=event.target.closest("[data-home-calendar-event]");if(homeEvent){const item=homeCalendarEvents.get(homeEvent.dataset.homeCalendarEvent);await navigate("calendar",{date:item?.date||""});return;}
    const focus=event.target.closest("[data-home-focus-view]");if(focus){let params={};try{params=JSON.parse(focus.dataset.homeFocusParams||"{}");}catch(_){ }await navigate(focus.dataset.homeFocusView,params);return;}
    const createProject=event.target.closest('[data-open="project-dialog"]');if(createProject)prepareProjectDialog(null);
    const editProject=event.target.closest("[data-edit-project]");if(editProject){event.preventDefault();prepareProjectDialog(state.currentProject);openDialog("project-dialog");return;}
    const record=event.target.closest("[data-open-record]");if(record){event.preventDefault();navigate("record-edit",{id:Number(record.dataset.openRecord),projectOrigin:projectRecordOrigin()});return;}
    const project=event.target.closest("[data-open-project]");if(project)navigate("project-workbench",{id:Number(project.dataset.openProject)});
    const projectResource=event.target.closest("[data-project-resource-open]");if(projectResource&&!event.target.closest("input")){await openProjectResource(projectResource.dataset.projectResourceOpen,Number(projectResource.dataset.resourceId));return;}
    const projectTab=event.target.closest("[data-project-section]");if(projectTab)renderProjectSection(projectTab.dataset.projectSection);
    if(event.target.closest("[data-project-view-records]"))renderProjectSection("records");
    const projectAdd=event.target.closest("[data-project-add]");if(projectAdd)openProjectPicker(projectAdd.dataset.projectAdd);
    const pickerQuery=event.target.closest("[data-picker-query]");if(pickerQuery){projectPicker.search=$("[data-picker-search]").value.trim();projectPicker.page=1;renderProjectPicker();}
    if(event.target.closest("[data-picker-select-filtered]")){const items=projectPicker.items.filter(item=>!projectPicker.search||JSON.stringify(item).toLowerCase().includes(projectPicker.search.toLowerCase()));items.forEach(item=>projectPicker.selection.add(item.id));renderProjectPicker();}
    if(event.target.closest("[data-picker-apply]"))applyProjectPicker();
    const projectQuery=event.target.closest("[data-project-resource-query]");if(projectQuery){const {section}=projectViewState(),local=projectResourceState(section);local.search=$("[data-project-resource-search]").value.trim();local.page=1;renderProjectSection(section);}
    const projectNewNote=event.target.closest("[data-project-new-note]");if(projectNewNote){navigate("notes");setTimeout(()=>{$("#new-note")?.click();if($("#note-project"))$("#note-project").value=state.currentProject?.id||"";},0);}
    if(event.target.closest("#project-import-file"))navigate("files",{project_id:state.currentProject?.id});
    if(event.target.closest("[data-project-upload-weekly]")){await navigate("weekly-library");await R.beginWeeklyUpload?.(state.currentProject?.id||null);}
    const remove=event.target.closest(".remove-step");if(remove){remove.closest("[data-step]").remove();$$('.step-number').forEach((node,index)=>node.textContent=String(index+1).padStart(2,"0"));markDirty();}
    const clear=event.target.closest("[data-clear-selection]");if(clear){recordSelection.clear();records();}
    const allMatches=event.target.closest("[data-select-all-matches]");if(allMatches){recordItems.forEach(item=>recordSelection.add(item.id));updateRecordSelection();toast(`已选择当前筛选的 ${recordItems.length} 项`);}
    const bulk=event.target.closest("[data-record-bulk]");if(bulk)recordBulk(bulk.dataset.recordBulk);
    const projectBulkButton=event.target.closest("[data-project-bulk]");if(projectBulkButton){await projectBulk(projectBulkButton.dataset.projectBulk);return;}
    if(event.target.closest("[data-project-select-all]")){projectItems.forEach(item=>projectSelection.add(item.id));updateProjectSelection();toast(`已选择当前筛选的 ${projectItems.length} 个项目`);return;}
    if(event.target.closest("[data-project-clear]")){projectSelection.clear();await projects();return;}
    if(event.target.closest("#record-inline-close")){await closeRecord();return;}
    if(event.target.closest("#export-select-all")){const query=exportQuery();delete query.pagination;delete query.page;delete query.page_size;const all=await invoke("record.list",query);const items=Array.isArray(all)?all:(all.items||[]);items.forEach(item=>exportSelection.add(item.id));await recordExport();toast(`已选择当前查询的 ${items.length} 条记录`);return;}
    if(event.target.closest("#export-clear-selection")){exportSelection.clear();selectedExportId=null;$$('[data-export-select]').forEach(box=>{box.checked=false;box.closest('.check-row')?.classList.remove('selected');});updateExportSelection();$("#export-preview-title").textContent="选择一条实验记录";$("#export-preview-body").innerHTML=`<div class="empty-state"><p>勾选记录后查看导出摘要。</p></div>`;return;}
  });
  document.addEventListener("change",event=>{if(event.target.matches('[data-select-record]')){const id=Number(event.target.dataset.selectRecord);event.target.checked?recordSelection.add(id):recordSelection.delete(id);event.target.closest('tr')?.classList.toggle('selected',event.target.checked);updateRecordSelection();}if(event.target.matches('[data-select-project]')){const id=Number(event.target.dataset.selectProject);event.target.checked?projectSelection.add(id):projectSelection.delete(id);event.target.closest('tr')?.classList.toggle('selected',event.target.checked);updateProjectSelection();}if(event.target.matches('[data-project-resource-select]')){const local=projectResourceState(projectViewState().section),id=Number(event.target.dataset.projectResourceSelect);event.target.checked?local.selection.add(id):local.selection.delete(id);}if(event.target.matches('[data-picker-select]')){const id=Number(event.target.dataset.pickerSelect);event.target.checked?projectPicker.selection.add(id):projectPicker.selection.delete(id);renderProjectPicker();}if(event.target.matches('[data-picker-select-page]')){const items=projectPicker.items.filter(item=>!projectPicker.search||JSON.stringify(item).toLowerCase().includes(projectPicker.search.toLowerCase())),page=paginate(items,projectPicker.page,projectPicker.pageSize);page.items.forEach(item=>event.target.checked?projectPicker.selection.add(item.id):projectPicker.selection.delete(item.id));renderProjectPicker();}if(event.target.matches('[data-export-select]')){const id=Number(event.target.dataset.exportSelect);event.target.checked?exportSelection.add(id):exportSelection.delete(id);event.target.closest('.check-row')?.classList.toggle('selected',event.target.checked);if(event.target.checked)selectExportRecord(id);updateExportSelection();}if(event.target.matches('#export-select-page')){$$('[data-export-select]').forEach(box=>{box.checked=event.target.checked;const id=Number(box.dataset.exportSelect);event.target.checked?exportSelection.add(id):exportSelection.delete(id);box.closest('.check-row')?.classList.toggle('selected',event.target.checked);});updateExportSelection();}});
  $("#project-form").addEventListener("submit",submitProject);$("#create-record-form").addEventListener("submit",submitRecord);
  $("#project-search").addEventListener("input",()=>{clearTimeout(state.projectTimer);projectsPage=1;state.projectTimer=setTimeout(projects,180);});$("#project-select-page").addEventListener("change",event=>{$$('[data-select-project]').forEach(box=>{box.checked=event.target.checked;const id=Number(box.dataset.selectProject);event.target.checked?projectSelection.add(id):projectSelection.delete(id);box.closest('tr')?.classList.toggle('selected',event.target.checked);});updateProjectSelection();});$("#record-query-button").addEventListener("click",()=>{recordsPage=1;records();});for(const id of ["record-search","record-date-start","record-date-end","record-project-filter","record-status-filter"])$("#"+id).addEventListener(id==="record-search"?"keydown":"change",event=>{if(id!=="record-search"||event.key==="Enter"){recordsPage=1;records();}});$("#record-query-reset").addEventListener("click",()=>{for(const id of ["record-search","record-date-start","record-date-end","record-project-filter","record-status-filter"])$("#"+id).value="";recordsPage=1;records();});$("#record-select-page").addEventListener("change",event=>{$$('[data-select-record]').forEach(box=>{box.checked=event.target.checked;const id=Number(box.dataset.selectRecord);event.target.checked?recordSelection.add(id):recordSelection.delete(id);box.closest('tr')?.classList.toggle('selected',event.target.checked);});updateRecordSelection();});
  $("#record-form").addEventListener("input",markDirty);
  $("#save-record").addEventListener("click",()=>saveRecord());
  $("#add-step").addEventListener("click",()=>{const steps=collectRecord().steps;steps.push({});renderSteps(steps);markDirty();});

  const recordMoreSummary=$("summary",recordMore);
  recordMore.addEventListener("click",event=>{
    if(!event.target.closest("button"))return;
    recordMore.open=false;
    recordMoreSummary.focus({preventScroll:true});
  },true);
  recordMore.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||!recordMore.open)return;
    event.preventDefault();
    recordMore.open=false;
    recordMoreSummary.focus({preventScroll:true});
  });
  document.addEventListener("click",event=>{
    if(recordMore.open&&!recordMore.contains(event.target))recordMore.open=false;
  });

  async function reloadRecord(){
    const id=state.currentRecord.id;clearTimeout(state.saveTimer);
    try{await openRecord({...state.params,id});}catch(error){toast(error.message);}
  }
  $("#reload-record").addEventListener("click",async()=>{
    if(await R.confirmAction("重新载入已保存版","重新载入会放弃当前未保存的输入。"))await reloadRecord();
  });
  $("#revise-record").addEventListener("click",()=>{
    revisionMode=true;
    lockRecordEditor();
    $("#cancel-record-revision").focus({preventScroll:true});
  });
  $("#cancel-record-revision").addEventListener("click",async()=>{
    if(state.dirty&&!await R.confirmAction("取消修订","取消修订会放弃当前未提交的输入。"))return;
    await reloadRecord();
    if(!revisionMode)$("#revise-record").focus({preventScroll:true});
  });
  $("#finalize-record").addEventListener("click",async()=>{
    if(!await saveRecord())return;
    if(!await R.confirmAction("定稿记录","定稿后普通编辑将锁定，后续更正通过修订保存。"))return;
    $$("input,textarea,select,button",$("#record-form")).forEach(node=>node.disabled=true);$("#finalize-record").disabled=true;
    const finalizingId=state.currentRecord.id,finalizingVersion=state.currentRecord.row_version;
    try{const result=await invoke("record.finalize",{id:finalizingId},finalizingVersion);if(state.view==="record-edit"&&state.currentRecord?.id===finalizingId){recordEditor.open(result);lockRecordEditor();}}
    catch(error){toast(error.message);}
    finally{$("#finalize-record").disabled=false;lockRecordEditor();}
  });
  $("#resume-strip").addEventListener("click",event=>navigate("record-edit",{id:Number(event.currentTarget.dataset.recordId)}));
  $("#export-record-button").addEventListener("click",exportSelected);$("#export-query-button").addEventListener("click",()=>{exportPage=1;recordExport();});$("#export-query-reset").addEventListener("click",()=>{for(const id of ["export-search","export-date-start","export-date-end","export-project-filter","export-status-filter"])$("#"+id).value="";exportPage=1;recordExport();});for(const id of ["export-search","export-date-start","export-date-end","export-project-filter","export-status-filter"])$("#"+id).addEventListener(id==="export-search"?"keydown":"change",event=>{if(id!=="export-search"||event.key==="Enter"){exportPage=1;recordExport();}});

  R.register("home",{load:home});R.register("projects",{load:projects});R.register("project-workbench",{load:projectWorkbench});R.register("records",{load:records});R.register("record-edit",{load:openRecord,save:saveRecord});R.register("record-files",{load:recordFiles});R.register("record-read",{load:recordRead});R.register("record-history",{load:recordHistory});R.register("record-export",{load:recordExport});

  async function recordBulk(action){const ids=[...recordSelection];if(!ids.length)return;const payload={ids,action};if(action==="trash"){if(!await R.confirmAction("移入回收站",`确认将已选择的 ${ids.length} 条实验记录移入回收站吗？`))return;}else if(action==="status"){payload.value=await bulkChoice("批量调整状态",[["in_progress","进行中"],["awaiting_analysis","待分析"],["completed","已完成"],["archived","已归档"]]);if(!payload.value)return;}else{payload.value=Number(await bulkChoice("批量调整项目",state.projects.map(x=>[String(x.id),x.title])));if(!payload.value)return;}await invoke("record.bulk",payload);recordSelection.clear();await records();toast("批量操作已完成");}
  async function projectBulk(action){const ids=[...projectSelection];if(!ids.length)return;if(action==="trash"){if(!await R.confirmAction("移入回收站",`确认将已选择的 ${ids.length} 个项目移入回收站吗？`))return;await invoke("project.bulk",{ids,action:"trash"});projectSelection.clear();await projects();await R.loadInitial();toast("项目已移入回收站");return;}if(action==="status"){const value=await bulkChoice("批量调整项目状态",[["active","进行中"],["paused","已暂停"],["completed","已完成"],["archived","已归档"]]);if(!value)return;await invoke("project.bulk",{ids,action:"status",status:value});projectSelection.clear();await projects();await R.loadInitial();toast("项目状态已批量更新");}}
  function bulkChoice(title,options){return new Promise(resolve=>{const trigger=document.activeElement;let dialog=$("#bulk-choice-dialog");if(!dialog){dialog=document.createElement("dialog");dialog.id="bulk-choice-dialog";document.body.append(dialog);}dialog.innerHTML=`<form method="dialog"><header><div><h2>${escapeHtml(title)}</h2><p>所选项目将统一更新，未选字段保持不变。</p></div></header><label>选择新值<select>${options.map(x=>`<option value="${escapeHtml(x[0])}">${escapeHtml(x[1])}</option>`).join("")}</select></label><footer><button class="button" value="cancel">取消</button><button class="button primary" value="confirm">应用</button></footer></form>`;dialog.addEventListener("close",()=>{const value=dialog.returnValue==="confirm"?dialog.querySelector("select").value:null;trigger?.focus?.();resolve(value);},{once:true});dialog.showModal();});}
})();
