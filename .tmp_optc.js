,67363:function(t,e,i){"use strict";
Object.defineProperty(e,"__esModule",{value:!0}
);
var o=i(16212),r=i(60979),n=i(97615),s=i(19908),a=i(79877),_=i(79714),c=i(65406),l=i(70163),u=i(95217),d=i(37216),p=(i(69245),i(90388));
function h(t){if(0!=t.length)return t[t.length-1]}
var f={ohno:"X.AA",call_domain_function:"X.AB",report_sync_telling:"X.AC",async_tell:"X.AD",event_bus:"X.AE",runtime_data:"X.AF",runtime_manager:"X.AG",default_target_entity_id:"X.BA",identities:"X.BB",static_data:"X.BC",proc_parameters:"X.CA",proc_return_value:"X.CB",proc_has_return_value:"X.CC",proc_do_return_value:"X.CD",proc_yield_after_call:"X.CE",dynamic_data:"X.DA",program_counter:"X.DB",current_frame:"X.DC",proc_call:"X.EA",before_expression:"X.EB",after_potential_blocker:"X.EC",increment_program_counter:"X.ED",reset_program_counter:"X.EE",after_iteration:"X.EF",finished:"X.EG"}
,g={ohno:"X.ohno",call_domain_function:"X.call_domain_function",report_sync_telling:"X.report_sync_telling",async_tell:"X.async_tell",event_bus:"X.event_bus",runtime_data:"X.runtime_data",runtime_manager:"X.runtime_manager",default_target_entity_id:"X.default_target_entity_id",identities:"X.identities",static_data:"X.static_data",proc_parameters:"X.proc_parameters",proc_return_value:"X.proc_return_value",proc_has_return_value:"X.proc_has_return_value",proc_do_return_value:"X.proc_do_return_value",proc_yield_after_call:"X.proc_yield_after_call",dynamic_data:"X.dynamic_data",program_counter:"X.program_counter",current_frame:"X.current_frame",proc_call:"X.proc_call",before_expression:"X.before_expression",after_potential_blocker:"X.after_potential_blocker",increment_program_counter:"X.increment_program_counter",reset_program_counter:"X.reset_program_counter",after_iteration:"X.after_iteration",finished:"X.finished"}
,v=function(){function t(t,e,i,o){this.ohno=t,this.source_map_entity=e,this.source_map_rbid=i,this.pretty_print_symbols=o,this.current_yield_group=0,this.top_yield_group_id=0,this.top_yield_ids={0:0}
,this.yield_group_stack=[],this.break_yield_reset_stack=[[]],this.tell_entity_target_stack=[],this.top_break_id=0,this.break_id_stack=[],this.n_warp_block_parents=0,this.top_parameter_id=0,this.top_static_data_id=0,this.async_tell_asts={}
,this.keyword=o?g:f,this.static_data=o?{}
:[]}
return t.prototype.gen_parameter_symbol=function(t){return this.top_parameter_id++,(this.pretty_print_symbols?t:"")+this.top_parameter_id}
,t.prototype.set_static=function(t,e){if(this.top_static_data_id++,this.pretty_print_symbols){var i=[t,this.top_static_data_id].join("");
return this.static_data[i]=e,i}
return this.static_data[this.top_static_data_id]=e,this.top_static_data_id.toString()}
,t.prototype.get_static_data=function(){return this.static_data}
,t.prototype.dynamic_data_size=function(){return this.top_parameter_id+1}
,t.prototype.push_yield_level=function(t){this.yield_group_stack.push(this.current_yield_group),this.top_yield_group_id++;
var e=this.top_yield_group_id;
this.current_yield_group=e,this.top_yield_ids[e]=0;
var i=h(this.break_yield_reset_stack);
if(void 0==i)throw this.ohno.compiler.system.popped_empty_yield_reset_stack({block:t}
);
return i.push(e),["switch (",this.keyword.program_counter,"[",e.toString(),"]) {case 0:"]}
,t.prototype.pop_yield_level=function(t){var e=this.yield_group_stack.pop();
if(void 0==e)throw this.ohno.compiler.system.popped_empty_yield_group_stack({block:t}
);
this.current_yield_group=e;
var i=h(this.break_yield_reset_stack);
if(void 0==i)throw this.ohno.compiler.system.popped_empty_yield_group_stack({block:t}
);
return i.pop(),"}
"}
,t.prototype.push_breakable=function(){this.break_yield_reset_stack.push([]);
var t="B"+this.top_break_id++;
return this.break_id_stack.push(t),t}
,t.prototype.pop_breakable=function(){this.break_id_stack.pop(),this.break_yield_reset_stack.pop()}
,t.prototype.get_current_break_reset_statements=function(t){var e=h(this.break_yield_reset_stack);
if(void 0==e)throw this.ohno.compiler.system.popped_empty_yield_reset_stack({block:t}
);
for(var i=[],o=0;
o<e.length;
o++){var r=e[o];
i.push(this.keyword.program_counter,"[",r.toString(),"] = 0;
")}
return i}
,t.prototype.push_target_entity=function(t){this.tell_entity_target_stack.push(t)}
,t.prototype.pop_target_entity=function(){this.tell_entity_target_stack.pop()}
,t.prototype.current_target_entity=function(){var t=h(this.tell_entity_target_stack);
return void 0==t?this.keyword.default_target_entity_id:t}
,t.prototype.get_tell_entity_target_stack=function(){return this.tell_entity_target_stack}
,t.prototype.current_break_id=function(t){return h(this.break_id_stack)}
,t.prototype.create_yield_point=function(){this.top_yield_ids[this.current_yield_group]++;
var t=this.top_yield_ids[this.current_yield_group];
return[this.keyword.increment_program_counter,"('",this.source_map_entity,"', '",this.source_map_rbid,"', ",this.current_yield_group.toString(),", ",t.toString(),");
 case ",t.toString(),": "]}
,t.prototype.create_before_expression_yield_point=function(t){this.top_yield_ids[this.current_yield_group]++;
var e=this.top_yield_ids[this.current_yield_group];
return["if (",this.keyword.before_expression,"('",t.id,"', '",this.source_map_entity,"', '",this.source_map_rbid,"', ",this.current_yield_group.toString(),", ",e.toString(),")) { return;
 }
","case ",e.toString(),": "]}
,t.prototype.create_after_potential_blocker_yield_point=function(t){this.top_yield_ids[this.current_yield_group]++;
var e=this.top_yield_ids[this.current_yield_group];
return["if (",this.keyword.after_potential_blocker,"('",t.id,"', '",this.source_map_entity,"', '",this.source_map_rbid,"', ",this.current_yield_group.toString(),", ",e.toString(),")) { return;
 }
","case ",e.toString(),": "]}
,t.prototype.create_iteration_yield_point=function(){return["if (",this.keyword.after_iteration,"(",this.is_inside_warp().toString(),")) { return;
 }
"]}
,t.prototype.create_yield_reset_point=function(){return[this.keyword.reset_program_counter,"('",this.source_map_entity,"', '",this.source_map_rbid,"', ",this.current_yield_group.toString(),");
"]}
,t.prototype.create_procedure_yield_point=function(){this.top_yield_ids[this.current_yield_group]++;
var t=this.top_yield_ids[this.current_yield_group];
return[this.keyword.proc_yield_after_call,"(",this.current_yield_group.toString(),", ",t.toString(),");
 return;
","case ",t.toString(),": "]}
,t.prototype.get_n_yield_groups=function(){return 1+this.top_yield_group_id}
,t.prototype.add_async_tell_ast=function(t){this.async_tell_asts[t.id]=t}
,t.prototype.get_async_tell_asts=function(){return this.async_tell_asts}
,t.prototype.is_inside_warp=function(){return this.n_warp_block_parents>=1}
,t.prototype.enter_warp_block=function(){this.n_warp_block_parents++}
,t.prototype.exit_warp_block=function(){this.n_warp_block_parents--}
,t}
(),m=function(){function t(t,e,i,o,r,n,s,a,_){var c=this;
this.block_pool=t,this.event_bus=e,this.log=i,this.ohno=o,this.prng_factory=r,this.u=n,this.block=s,this.config=a,this.registry=_,this.params_block_dict={}
,this.deterministic=void 0!=n.config.get().deterministic;
var l=function(){c.should_pretty_print=!1;
var t=c.config.get().opti_compiler;
void 0!=t&&(c.should_pretty_print=t.pretty_print),c.keyword=c.should_pretty_print?g:f}
;
l(),this.event_bus.system.config_updated.immediate.sub(l)}
return t.prototype.comment=function(t,e){if(void 0===e&&(e=!0),!this.should_pretty_print)return"";
var i=e?"\n":"",o=JSON.stringify(t);
return o=o.substring(1,o.length-2),i+"/* "+(o=t.replace(/\*\//,"{{{*./}
}
}
"))+" */"+i}
,t.prototype.create_catch_all_error=function(t,e,i){var o={caught_at:t}
;
return void 0!=i&&(o.block=i),e instanceof u.Catastrophe?(e.annotation=e.annotation||{}
,r(e.annotation,o),e):this.ohno.compiler.system.unknown_compiler_error(e,o)}
,t.prototype.compile=function(t,e,i,o){var s,a,_,c,l,d;
try{this.state=new v(this.ohno,t,e,this.should_pretty_print);
var p=this.compile_statement(o),h=this.wrap_with_top_level(p);
s=n(h.statements).join(""),a=this.state.get_static_data(),_=this.state.dynamic_data_size(),c=this.state.get_n_yield_groups(),l=this.state.get_async_tell_asts()}
catch(m){var f={block:o,interpreter_id:i,source_map_rbid:e,source_entity_id:t,proc_id:this.block.is.procedures_defnoreturn(o)?o.procedure_name:void 0}
;
if(m instanceof u.Catastrophe){var g=m.annotation||{}
;
throw r(g,f),void 0==g.block_id&&void 0!=g.block&&(g.block_id=g.block.id),void 0==g.block_type&&void 0!=g.block&&(g.block_type=g.block.type),m.annotation=g,m}
throw this.ohno.compiler.system.unknown_compiler_error(m,f)}
try{d=new Function("X",s)()}
catch(m){throw this.ohno.compiler.system.constructed_bad_javascript(m,{root_block_id:e,entity_id:t,invalid_script:s}
)}
return{script:d,static_data:a,dynamic_data_size:_,n_yield_groups:c,async_tell_asts:l,params_block_dict:this.params_block_dict}
}
,t.prototype.wrap_with_top_level=function(t){var e=this.state.create_yield_point();
return{statements:["return function optifun(X) {","switch (",this.keyword.program_counter,"[0]) {","case 0: ",t.statements,e,this.keyword.finished,"();
","}
}
"]}
}
,t.prototype.compile_statement=function(t){try{if(void 0==t)return{statements:""}
;
var e=[];
e.push(this.state.create_before_expression_yield_point(t));
var i=!1,o=!1;
if(t.disabled){if(void 0!=t.next_block&&0==o){var r=this.compile_statement(t.next_block);
e.push(r.statements)}
return{statements:e}
}
if(this.block.is.repeat_forever(t)){i=!0;
r=this.compile_repeat_forever(t);
e.push(r.statements)}
else if(this.block.is.repeat_forever_until(t)){i=!0;
r=this.compile_repeat_forever_until(t);
e.push(r.statements)}
else if(this.block.is.wait_until(t)){i=!0;
r=this.compile_wait_until(t);
e.push(r.statements)}
else if(this.block.is.repeat_n_times(t)){i=!0;
r=this.compile_repeat_n_times(t);
e.push(r.statements)}
else if(this.block.is.traverse_number(t)){i=!0;
r=this.compile_traverse_number(t);
e.push(r.statements)}
else if(this.block.is.break(t)){r=this.compile_break(t);
e.push(r.statements)}
else if(this.block.is.procedures_defnoreturn(t)){var n=t.child_block[0];
if(void 0==n)i=!0;
else{r=this.compile_statement(n);
e.push(r.statements)}
}
else if(this.block.is.procedures_callnoreturn(t)){r=this.compile_procedure_call(t);
e.push(r.pre)}
else if(this.block.is.cond_block(t))if(i=!0,this.block.is.controls_if_variable(t)){r=this.compile_conditional_variable(t);
e.push(r.statements)}
else{r=this.compile_conditional(t);
e.push(r.statements)}
else if(this.block.is.async_tell(t)){i=!0;
r=this.compile_async_tell(t);
e.push(r.statements)}
else if(this.block.is.sync_tell(t)){i=!0;
r=this.compile_sync_tell(t);
e.push(r.statements)}
else if(this.block.is.warp(t)){i=!0;
r=this.compile_warp(t);
e.push(r.statements)}
else if(this.block.is.event_block(t)){i=!0;
r=this.compile_event(t);
e.push(r.statements)}
else if(this.block.is.responder_block(t)){i=!0;
r=this.compile_responder(t);
e.push(r.statements)}
else if(this.block.is.lifetime_responder_type(t.type)){i=!0;
r=this.compile_responder(t);
e.push(r.statements)}
else if(this.block.is.procedures_return_value(t)){i=!0,o=!0;
r=this.compile_procedure_return_value(t);
e.push(r.statements)}
else{r=this.compile_expression(t);
e.push(r.pre),e.push(r.expr)}
if(0!=e.length&&0==i&&e.push(";
"),void 0!=t.next_block&&0==o){r=this.compile_statement(t.next_block);
e.push(r.statements)}
return{statements:e}
}
catch(s){throw this.create_catch_all_error("compile_statement",s,t)}
}
,t.prototype.opt_safe_static=function(t){if(_(t)||c(t)||a(t))return JSON.stringify(t);
throw this.ohno.system.called_opt_safe_static_with_strange_value({value:t}
)}
,t.prototype.static_is_safe=function(t){return void 0!=t&&null!=t&&(!!a(t)||(_(t)?t!=1/0&&!isNaN(t)&&t!=-1/0:!!c(t)&&this.u.misc.is_safe_string(t)))}
,t.prototype.compile_expression=function(t){if(t.disabled&&"traverse_number_value"!==t.type)throw"get_answer"===t.type||"get_choice_and_index"===t.type?this.ohno.compiler.user.unsupported_in_scene(new Error,{block:t}
):this.ohno.compiler.user.disabled_param(new Error,{block:t}
);
try{if(this.block.is.atomic_type(t.type)){var e=t.params[Object.keys(t.params)[0]];
if(this.static_is_safe(e))return{pre:"",expr:this.opt_safe_static(e)}
;
var i=this.state.set_static(t.type+"__"+t.id,e);
return{pre:"",expr:this.opt_static(i)}
}
}
catch(s){throw this.ohno.compiler.user.error_constructing_value_from_atomic_block(s,{block:t}
)}
try{if(this.block.is.logic_empty(t))return this.compile_logic_empty(t);
var o=this.state.create_before_expression_yield_point(t),r=void 0;
if(this.block.is.procedures_callreturn(t))r=this.compile_procedure_call(t);
else if(this.block.is.procedures_parameter(t))r=this.compile_procedure_parameter(t);
else if(this.block.is.traverse_number_value(t))r=this.compile_domain_functions(t);
else{if(!this.block.is.domain_block(t)){var n=t;
throw this.ohno.compiler.system.unknown_expression({unknown_expression_type:n.type,block:n}
)}
r=this.compile_domain_functions(t)}
return{pre:[o,r.pre],expr:r.expr}
}
catch(s){throw this.create_catch_all_error("compile_expression",s,t)}
}
,t.prototype.compile_conditional_variable=function(t){try{var e=t,i=this.state.gen_parameter_symbol("if_matched_"),o=this.opt_params(i),r=[this.comment("CONDITIONAL_VARIABLE"),this.opt_create_params(i),o," = false;
"],n=t.child_block[0],s=this.state.gen_parameter_symbol("if_cond0_"),a=this.opt_params(s),_=this.state.push_yield_level(t),c=this.compile_params("__if_variable_"+t.id+"__",{compare:e.variable_compare_op,value:e.variable_compare_value}
),l=[this.opt_params(c.dynamic_data_id),"['compare']"],u=[this.opt_params(c.dynamic_data_id),"['value']"],d=[this.keyword.runtime_manager,".get_variable('",e.variable_id,"')"];
if(r.push("if (!",o,") {",_,c.statements,this.state.create_yield_reset_point(),this.state.pop_yield_level(t),"}
"),r.push(a," = !",o," && (","(",l," === '>' ? ",d," > ",u," : ",l," === '<' ? ",d," < ",u," : ",l," === '=' ? ",d," == ",u," : false)",");
"),void 0!=n){var p=this.state.push_yield_level(t),h=this.compile_statement(n),f=this.state.create_yield_reset_point(),g=this.state.pop_yield_level(t);
r.push(this.comment("IF_BRANCH"),"if (",a,") {",o," = true;
",p,h.statements,f,g,"}
")}
return{statements:r}
}
catch(v){throw this.create_catch_all_error("compile_conditional_variable",v,t)}
}
,t.prototype.compile_conditional=function(t){var e=this;
try{var i=[],o=void 0;
if(this.block.is.controls_if_dropdown(t)?(i.push(this.comment("CONDITIONAL_DROPDOWN")),o=t.if_dropdown_conditions):(i.push(this.comment("CONDITIONAL")),o=t.conditions),0==t.child_block.length||0==o.length)return{statements:""}
;
var r=this.state.gen_parameter_symbol("if_matched"),n=this.opt_params(r);
i.push(this.state.create_yield_point()),i.push(n," = false;
");
for(var s=function(i,o){if(void 0==i)return[];
var r=[e.comment("COND_BRANCH "+(void 0!==o?o:"ELSE"))];
r.push(e.state.push_yield_level(t));
var n=e.compile_statement(i);
return r.push(n.statements),r.push(e.state.create_yield_reset_point()),r.push(e.state.pop_yield_level(t)),r}
,a=0;
a<o.length;
a++){var _=o[a],c=t.child_block[a];
if(void 0!=_){var l=this.state.gen_parameter_symbol("if_cond"+a+"_"),u=this.opt_params(l),d=this.state.push_yield_level(t),p=void 0;
if("string"!==typeof _)p=this.compile_expression(_);
else{var h=this.block_pool.clone(t);
h.type=_,h.kind="domain_block",p=this.compile_expression(h),this.block_pool.release(h)}
var f=this.state.create_yield_reset_point(),g=this.state.pop_yield_level(t),v=this.state.create_yield_point(),m=s(c,a),y=this.state.create_yield_point();
i.push(this.comment("COND_CHECK "+a),"if (!",n,") {",d,p.pre,f,g,"}
"),i.push(u," = !",n," && ",p.expr,";
"),i.push(n," = ",n," || ",u,";
"),i.push(v),i.push("if (",u,") {",m,"}
"),i.push(y)}
}
var b=t.child_block[o.length];
if(void 0!=b){m=s(b);
i.push("if (!",n,") {",m,"}
")}
return{statements:i}
}
catch(w){throw this.create_catch_all_error("compile_conditional",w,t)}
}
,t.prototype.compile_sync_tell=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
var e=this.compile_params("__sync_tell_"+t.id+"__",t.params),i=[this.opt_params(e.dynamic_data_id),"['sprite']"];
this.state.push_target_entity(i);
var o=this.state.push_yield_level(t),r=this.compile_statement(t.child_block[0]),n=this.state.create_yield_reset_point(),s=this.state.pop_yield_level(t);
return this.state.pop_target_entity(),{statements:[this.comment("SYNC_TELL"),e.statements,"if (",this.keyword.report_sync_telling,"('",t.id,"', ",i,")) {",o,r.statements,n,s,"}
"]}
}
catch(a){throw this.create_catch_all_error("compile_sync_tell",a,t)}
}
,t.prototype.compile_warp=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
this.state.enter_warp_block();
var e=this.compile_statement(t.child_block[0]);
return this.state.exit_warp_block(),{statements:[this.comment("WARP"),e.statements]}
}
catch(i){throw this.create_catch_all_error("compile_warp",i,t)}
}
,t.prototype.compile_async_tell=function(t){try{var e=t.child_block[0];
if(void 0==e)return{statements:""}
;
this.state.add_async_tell_ast(e);
var i=this.compile_params("__async_tell_"+t.id+"__",t.params),o=[this.opt_params(i.dynamic_data_id),"['sprite']"];
return{statements:[this.comment("ASYNC_TELL"),i.statements,this.keyword.async_tell,"('",e.id,"', ",this.state.current_target_entity(),", ",o,", ",this.state.is_inside_warp().toString(),");
"]}
}
catch(r){throw this.create_catch_all_error("compile_async_tell",r,t)}
}
,t.prototype.compile_repeat_forever=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
var e=this.state.push_breakable(),i=this.state.push_yield_level(t),o=this.compile_statement(t.child_block[0]),r=this.state.create_yield_reset_point(),n=this.state.create_iteration_yield_point(),s=this.state.pop_yield_level(t);
return this.state.pop_breakable(),{statements:[this.comment("REPEAT_FOREVER"),e,": while (true) {",i,o.statements,r,n,s,"}
"]}
}
catch(a){throw this.create_catch_all_error("compile_repeat_forever",a,t)}
}
,t.prototype.compile_repeat_forever_until=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
var e=this.state.push_breakable(),i=this.state.push_yield_level(t),o=this.compile_params("__repeat_forever_until_"+t.id+"__",t.params),r=[this.opt_params(o.dynamic_data_id),"['condition']"],n=this.state.create_yield_reset_point(),s=this.compile_statement(t.child_block[0]),a=this.state.create_yield_reset_point(),_=this.state.create_iteration_yield_point(),c=this.state.pop_yield_level(t);
return this.state.pop_breakable(),{statements:[this.comment("REPEAT_FOREVER_UNTIL"),e,": while (true) {",i,o.statements,"if (",r,") {",n,"break ",e,";
}
",s.statements,a,_,c,"}
"]}
}
catch(l){throw this.create_catch_all_error("compile_repeat_forever_until",l,t)}
}
,t.prototype.compile_repeat_n_times=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
var e=this.compile_params("__repeat_n_times_"+t.id+"__",t.params),i=this.state.push_breakable(),o=this.state.push_yield_level(t),r=[this.opt_params(e.dynamic_data_id),"['times']"],n=this.state.create_yield_reset_point(),s=this.compile_statement(t.child_block[0]),a=this.state.create_yield_reset_point(),_=this.state.create_iteration_yield_point(),c=this.state.pop_yield_level(t);
return this.state.pop_breakable(),{statements:[this.comment("REPEAT_N_TIMES"),e.statements,i,": while (true) {",o,"if (",r," <= 0) {",n,"break ",i,";
}
",r,"--;
",s.statements,a,_,c,"}
"]}
}
catch(l){throw this.create_catch_all_error("compile_repeat_n_times",l,t)}
}
,t.prototype.compile_traverse_number=function(t){try{if(void 0==t.child_block[0])return{statements:""}
;
var e=this.compile_params("__traverse_number_"+t.id+"__",t.params),i=this.state.push_breakable(),o=this.state.push_yield_level(t),r=[this.opt_params(e.dynamic_data_id),"['from']"],n=[this.opt_params(e.dynamic_data_id),"['to']"],s=[this.opt_params(e.dynamic_data_id),"['by']"],a=[this.opt_params(e.dynamic_data_id),"['value']"],_=this.state.create_yield_reset_point(),c=this.compile_statement(t.child_block[0]),l=this.state.create_yield_reset_point(),u=this.state.create_iteration_yield_point(),d=this.state.pop_yield_level(t);
return this.state.pop_breakable(),{statements:[this.comment("TRAVERSE_NUMBER"),e.statements,i,": while (true) {",o,"var warn_iters = [];
","if (isNaN(",r,")) {warn_iters.push('from')}
;
","if (isNaN(",n,")) {warn_iters.push('to')}
;
","if (isNaN(",s,") &&",s,"!== undefined) {warn_iters.push('by')}
;
","if (warn_iters.length) {",this.keyword.event_bus,".warning.runtime.send({error: ",this.keyword.ohno,".warning.block_parameter_illegal({block_id: '",t.id,"', source_entity_id: '",this.state.source_map_entity,"', current_frame: ",this.keyword.current_frame,", input: warn_iters.join()}
)}
);
",_,"break ",i,";
","}
","if (",r,"<=",n,") {",r,"= Math.ceil(",r,");
","if (",r,">",n,") {",_,"break ",i,";
","}
","}
 else {",r,"= Math.floor(",r,");
","if (",r,"<",n,") {",_,"break ",i,";
","}
","}
","if (",s," === undefined)",s," = 1;
","if (isNaN(Number(",s,")) || Number(",s,") <= 0) {",s," = 0;
","}
 else {",s," = Math.abs(Math.round(",s,"));
","}
","if (",a," === 'INIT') {",a," =",r,";
}
","else if (isNaN(",a,")) {",_,"break ",i,";
}
","if (",r," <= ",n,") {","if (",a," > ",n,") {",this.keyword.runtime_data,".set_arbitrary_data('",t.id,"', undefined);
",_,"break ",i,";
}
",this.keyword.runtime_data,".set_arbitrary_data('",t.id,"', ",a,");
",a," += ",s,";
","}
 else {","if (",a," < ",n,") {",this.keyword.runtime_data,".set_arbitrary_data('",t.id,"', undefined);
",_,"break ",i,";
}
",this.keyword.runtime_data,".set_arbitrary_data('",t.id,"', ",a,");
",a," -= ",s,";
","}
",c.statements,l,u,d,"}
"]}
}
catch(p){throw this.create_catch_all_error("compile_traverse_number",p,t)}
}
,t.prototype.compile_wait_until=function(t){try{var e=this.state.push_breakable(),i=this.state.push_yield_level(t),o=this.compile_params("__wait_until_"+t.id+"__",t.params),r=[this.opt_params(o.dynamic_data_id),"['condition']"],n=this.state.create_yield_reset_point(),s=this.state.create_yield_reset_point(),a=this.state.create_iteration_yield_point(),_=this.state.pop_yield_level(t);
return this.state.pop_breakable(),{statements:[this.comment("WAIT_UNTIL"),e,": while (true) {",i,o.statements,"if (",r,") {",n,"break ",e,";
}
",s,a,_,"}
"]}
}
catch(c){throw this.create_catch_all_error("compile_wait_until",c,t)}
}
,t.prototype.compile_break=function(t){try{var e=this.state.current_break_id(t),i=this.config.get().loop_break_error_type,o=[];
if(e)o=[this.comment("BREAK"),this.state.get_current_break_reset_statements(t),this.state.create_yield_reset_point(),"break ",e,";
"];
else{if("warning"!==i)throw this.ohno.compiler.user.tried_to_break_outside_of_loop({block:t}
);
this.event_bus.warning.runtime.send({error:this.ohno.warning.tried_to_break_outside_of_loop({block:t}
)}
)}
return{statements:o}
}
catch(r){throw this.create_catch_all_error("compile_break",r,t)}
}
,t.prototype.compile_logic_empty=function(t){try{return{pre:[],expr:["false"]}
}
catch(e){throw this.create_catch_all_error("compile_logic_empty",e,t)}
}
,t.prototype.compile_domain_functions=function(t){try{var e=this.registry.get_domain_function_index(t.type);
if(void 0==e){if(!this.config.get().ignore_missing_domain_function)throw this.ohno.client.missing_domain_function({ns_id:t.type}
);
e=-1}
var i=this.compile_params("__domain_block_"+t.type+"_"+t.id+"__",t.params),o=[];
o.push(i.statements);
var r=this.state.gen_parameter_symbol("domain_wrap"),n=this.opt_params(r),s=0!==this.state.get_tell_entity_target_stack().length,a=[[this.keyword.call_domain_function,"('",r,"', ",e.toString(),", '",t.id,"', ",this.opt_params(i.dynamic_data_id),", ",this.state.current_target_entity(),", ",s.toString(),");
"],this.state.create_after_potential_blocker_yield_point(t)];
return{pre:[this.comment('DOMAIN_FUNCTION PRE "'+t.type+'"'),o,a],expr:[n,this.comment('DOMAIN_FUNCTION EXPR "'+t.type+'"',!1)]}
}
catch(_){throw this.create_catch_all_error("compile_domain_functions",_,t)}
}
,t.prototype.compile_event=function(t){try{var e=this.state.gen_parameter_symbol("if_triggered"),i=this.opt_params(e),r=this.compile_domain_functions(t),n=this.state.create_yield_point(),s=this.state.create_yield_point(),a=this.state.push_yield_level(t),_=this.compile_statement(t.child_block[0]),c=this.state.create_yield_reset_point(),l=this.state.pop_yield_level(t),u=[this.keyword.runtime_manager,".notify_interpreter_body_start(",JSON.stringify(t.type),", ",this.keyword.identities,");
"];
return{statements:o.__spreadArrays([this.comment('EVENT "'+t.type+'"'),r.pre,n,i," = ",r.expr,";
",s,"if (",i,") {",a],u,[_.statements,c,l,"}
"])}
}
catch(d){throw this.create_catch_all_error("compile_event",d,t)}
}
,t.prototype.compile_responder=function(t){try{var e=this.compile_statement(t.child_block[0]),i=[this.keyword.runtime_manager,".notify_interpreter_body_start(",JSON.stringify(t.type),", ",this.keyword.identities,");
"];
return{statements:o.__spreadArrays([this.comment("RESPONDER")],i,[e.statements])}
}
catch(r){throw this.create_catch_all_error("compile_responder",r,t)}
}
,t.prototype.compile_procedure_call=function(t){try{var e=this.compile_params("__"+t.type+"_"+t.id+"__",t.params),i=[];
return i.push(this.comment('PROCEDURE_CALL PRE "'+t.procedure_name+'"')),i.push(e.statements),i.push(this.state.create_yield_point()),i.push([this.keyword.proc_call,"('",t.procedure_name,"', ",this.state.current_target_entity(),", ",this.opt_params(e.dynamic_data_id),", '",t.id,"', ",this.state.is_inside_warp().toString(),");
"]),i.push(this.state.create_procedure_yield_point()),{pre:i,expr:[this.keyword.proc_return_value,this.comment('PROCEDURE_CALL EXPR "'+t.procedure_name+'"',!1)]}
}
catch(o){throw this.create_catch_all_error("compile_procedure_call",o,t)}
}
,t.prototype.compile_procedure_parameter=function(t){var e,i=this.u.block.get_first_ancestor_satisfying(t,(function(t){return void 0==t.parent_block}
));
if(void 0==i)throw this.ohno.compiler.system.could_not_find_root_block({block:t}
);
if(!this.u.block.is.procedures_defnoreturn(i))throw this.ohno.compiler.user.procedure_parameter_outside({block:t}
);
if(void 0==t.params||void 0==t.params.param_name||!c(t.params.param_name))throw this.ohno.compiler.system.could_not_find_procedure_parameter_name({block:t}
);
if(e=t.params.param_name,!i.params[e])throw this.ohno.compiler.user.procedure_no_such_parameter({param_name:e,block:t}
);
try{var o=this.compile_params("__"+t.type+"_"+t.id+"__",t.params),r=[this.opt_params(o.dynamic_data_id),"['param_name']"],n=[this.keyword.proc_parameters,"[",r,"]",this.comment('PROCEDURE_PARAMETER EXPR "'+e+'"',!1)];
return{pre:[this.comment('PROCEDURE_PARAMETER PRE "'+e+'"'),o.statements,"if (",n," == undefined) {throw ",this.keyword.ohno,".user.proc_parameter_without_value({",'"block_id": \'',t.id,"'}
);
}
"],expr:n}
}
catch(s){throw this.create_catch_all_error("compile_procedure_parameter",s,t)}
}
,t.prototype.compile_procedure_return_value=function(t){var e=this.u.block.get_first_ancestor_satisfying(t,(function(t){return void 0==t.parent_block}
));
if(void 0===e||!this.u.block.is.procedures_defnoreturn(e))throw this.ohno.compiler.user.procedure_return_outside({block:t}
);
var i=this.comment("PROCEDURE_RETURN_VALUE");
try{if(void 0===t.params.VALUE)return{statements:[i,this.keyword.proc_do_return_value,"('",t.id,"', ","undefined",");
 return;
"]}
;
var o=this.compile_params("__"+t.type+"_"+t.id+"__",t.params),r=[this.opt_params(o.dynamic_data_id),"['VALUE']"];
return{statements:[i,o.statements,this.keyword.proc_do_return_value,"('",t.id,"', ",r,");
 return;
"]}
}
catch(n){throw this.create_catch_all_error("compile_procedure_return_value",n,t)}
}
,t.prototype.compile_params=function(t,e){var i;
try{var o=this.config.get().nan_to_zero_conversion_blocks,r=[this.comment('PARAMS "'+t+'"'),this.state.create_yield_point()],n=this.state.gen_parameter_symbol(t+"_params");
r.push(this.opt_create_params(n));
var a=null===(i=e)||void 0===i?void 0:i.times,_=Object.keys(e);
if(0==_.length)return{dynamic_data_id:n,statements:r}
;
a&&o&&o.some((function(e){return t.includes(e)}
))&&(this.params_block_dict[a.id]=a),this.deterministic&&(_=l(_,s));
for(var c=0;
c<_.length;
c++){var u=_[c],d=e[u];
if(this.block.is.compiled_block(d)){var p=this.compile_expression(d);
r.push(p.pre),r.push(this.state.create_yield_point()),r.push(this.opt_set_param(n,u,p.expr))}
else{r.push(this.state.create_yield_point());
var h=void 0;
if(this.static_is_safe(d))h=this.opt_safe_static(d);
else{var f=this.state.set_static(t+"_"+u,d);
h=this.opt_static(f)}
r.push(this.opt_set_param(n,u,h))}
}
return r.push(this.state.create_yield_point()),{dynamic_data_id:n,statements:r}
}
catch(g){throw this.create_catch_all_error("compile_params",g)}
}
,t.prototype.opt_static=function(t){return this.should_pretty_print?[this.keyword.static_data,"['",t,"']"]:[this.keyword.static_data,"[",t,"]"]}
,t.prototype.opt_params=function(t){return this.should_pretty_print?[this.keyword.dynamic_data,"['",t,"']"]:[this.keyword.dynamic_data,"[",t,"]"]}
,t.prototype.opt_create_params=function(t){return[this.opt_params(t)," = {}
;
"]}
,t.prototype.opt_set_param=function(t,e,i){return[this.opt_params(t),"['",e,"'] = ",i,";
"]}
,t=o.__decorate([d.injectable(),o.__param(0,d.inject(p.BINDING.BlockPool)),o.__param(1,d.inject(p.BINDING.EventBus)),o.__param(2,d.inject(p.BINDING.Log)),o.__param(3,d.inject(p.BINDING.Ohno)),o.__param(4,d.inject(p.BINDING.PRNGFactory)),o.__param(5,d.inject(p.BINDING.Util)),o.__param(6,d.inject(p.BINDING.BlockUtil)),o.__param(7,d.inject(p.BINDING.Config)),o.__param(8,d.inject(p.BINDING.Registry)),o.__metadata("design:paramtypes",[Object,Object,Object,Object,Object,Object,Object,Object,Object])],t)}
();
e.OptiCompilerImpl=m}
