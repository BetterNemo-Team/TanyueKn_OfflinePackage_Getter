,60185:function(t,e,i){"use strict";
Object.defineProperty(e,"__esModule",{value:!0}
);
var o,r=i(16212),n=i(38504),s=i(70163),a=i(19908),_=i(88907),c=i(60979),l=i(95217),u=i(28086),d=i(71033),p=i(26709),h="__main__";
!function(t){t[t.Break=0]="Break",t[t.Done=1]="Done",t[t.Yield=2]="Yield",t[t.Finish=3]="Finish",t[t.EvalArg=4]="EvalArg",t[t.EvalChild=5]="EvalChild",t[t.EvalWarp=6]="EvalWarp",t[t.EvalTell=7]="EvalTell",t[t.ProcedureCall=8]="ProcedureCall",t[t.ProcedureReturn=9]="ProcedureReturn"}
(o||(o={}
));
var f={kind:o.Done,has_value:!1,value:void 0,never_needs_to_yield:!1}
,g={kind:o.Done,has_value:!1,value:void 0,never_needs_to_yield:!0}
,v=function(){function t(t,e,i,o,r,n,s,a,_,c,l,u,d,p,h,g,v,m,y,w,k){var E=this;
this.util=t,this.ohno=e,this.event_bus=i,this.run_mgr=o,this.runtime_data=r,this.block_pool=n,this.domain_functions=s,this.priorities=_,this.original_identities=c,this.max_procedure_calls_per_interpreter_step=d,this.max_warp_iterations_per_interpreter_step=p,this.warp_interpreter_millisecond_time_limit=h,this.max_call_stack_size=g,this.tell_should_ensure_entity_exists=v,this.deterministic=m,this.is_warped=y,this.action_parameters=w,this.on_finished=k,this.should_report_current_running_block=!1,this.n_warp_iterations=0,this.n_procedure_calls=0,this.warp_tick_start=0,this.current_frame=void 0,this.return_after_final_yield=!1,this.on_interpreter_finished_invoked=!1,this.eval_repeat_forever=function(){}
,this.eval_repeat_n_times=function(t,e){if(0==b(e,"has_times",!1)&&E.needs_eval_params()){var i=E.eval_params();
if(void 0!=i)return i}
e.has_times=!0;
var o=b(e,"n_times_done",0),r=E.util.config.get().nan_to_zero_conversion_blocks,n=e.param_meta.args.times;
if(r&&r.includes(E.current_block.kind)&&(n="string"===typeof n||isNaN(n)?0:n),o>=n)return f;
e.n_times_done+=1}
,this.eval_traverse_number=function(t,e){if(0==b(e,"has_times",!1)&&E.needs_eval_params()){var i=E.eval_params();
if(void 0!=i)return i}
e.has_times=!0;
var o=b(e,"n_times_done",0),r=e.param_meta.args.from,n=e.param_meta.args.to;
if(r<=n){if((r=Math.ceil(r))>n)return f}
else if((r=Math.floor(r))<n)return f;
var s=e.param_meta.args.by;
void 0===s&&(s=1),s=isNaN(Number(s))||Number(s)<=0?0:Math.abs(Math.round(s));
var a=b(e,"n_value",r);
return E.runtime_data.set_arbitrary_data(t.id,a),o>=Math.floor(Math.abs((r-n)/s))+1?(E.runtime_data.set_arbitrary_data(t.id,void 0),f):(e.n_times_done+=1,isNaN(e.n_value)?(E.runtime_data.set_arbitrary_data(t.id,void 0),f):void(e.n_value+=r<n?s:-s))}
,this.eval_repeat_forever_until=function(t,e){if(E.needs_eval_params()){var i=E.eval_params();
if(void 0!=i)return i}
var o=e.param_meta.args.condition;
if(e.param_meta=null,o)return f}
,this.root_block=a,this.metadata={priorities:_,original_identities:c,typeclass_id:c.typeclass_id,interpreter_id:c.interpreter_id,type:a.type,group_id:l}
,this.should_report_current_running_block=u,this.program_state=this.empty_state(c.target_entity,y)}
return t.prototype.reset=function(){this.return_after_final_yield=!1,this.on_interpreter_finished_invoked=!1,this.program_state=this.empty_state(this.original_identities.target_entity,this.is_warped)}
,t.prototype.dispose=function(){}
,t.prototype.is_inside_warp=function(){return this.is_warped||this.current_frame.is_warped||this.current_frame.n_warp_parents>0}
,t.prototype.step=function(){if(this.return_after_final_yield){var t=p.StepResult.finished;
return this.maybe_call_on_interpreter_finished(t),t}
this.n_warp_iterations=0,this.n_procedure_calls=0,this.deterministic||(this.warp_tick_start=this.run_mgr.wall_clock_now()),this.run_mgr.set_current_interpreter_not_blocked();
try{var e=this.do_step();
return this.maybe_call_on_interpreter_finished(e),e}
catch(o){var i={interpreter_id:this.original_identities.interpreter_id,interpreter_stack:this.get_current_stack()}
;
if(o instanceof l.Catastrophe)throw o.annotation=o.annotation||{}
,o.annotation=_(o.annotation,i),o;
throw this.ohno.system.unknown_system_error(o,i)}
}
,t.prototype.maybe_call_on_interpreter_finished=function(t){t!==p.StepResult.finished||void 0===this.on_finished||this.on_interpreter_finished_invoked||(this.on_interpreter_finished_invoked=!0,this.on_finished(this.original_identities.source_map_rbid))}
,t.prototype.get_stack_frame=function(){var t=m(this.program_state.proc_stack);
if(void 0==t)throw this.ohno.system.procedure_popped_empty_call_stack({source_map_rbid:this.original_identities.source_map_rbid,source_entity_id:this.original_identities.source_map_entity,block:this.current_block,block_id:void 0==this.current_block?void 0:this.current_block.id,block_type:void 0==this.current_block?void 0:this.current_block.type}
);
return t}
,t.prototype.do_step=function(){var t=this.get_stack_frame();
for(this.current_frame=t,this.current_block=t.current_block,this.program_state.proc_stack_changed=!1;
;
){if(this.program_state.proc_stack_changed&&(this.program_state.proc_stack_changed=!1,t=this.get_stack_frame(),this.current_frame=t,this.current_block=t.current_block,this.n_procedure_calls>this.max_procedure_calls_per_interpreter_step))return p.StepResult.yielding;
var e=this.step_eval_dispatch();
if(e===o.Yield)return p.StepResult.yielding;
if(e===o.Finish)return p.StepResult.finished;
if(e!==o.Break)if(e.kind!=o.Done)if(e.kind!=o.EvalArg)if(e.kind!=o.EvalChild)if(e.kind!=o.EvalTell)if(e.kind!=o.EvalWarp)if(e.kind!=o.ProcedureCall){if(e.kind!=o.ProcedureReturn)throw y(e,this.ohno.system.unhandled_run_block_result(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{block_result:e}
)));
if(this.program_state.proc_stack.length<2){if(void 0==this.current_frame)throw this.ohno.user.procedure_return_outside({source_map_rbid:this.original_identities.source_map_rbid,source_entity_id:this.original_identities.source_map_entity,block:this.current_block,block_id:void 0==this.current_block?void 0:this.current_block.id,block_type:void 0==this.current_block?void 0:this.current_block.type}
);
throw this.ohno.user.procedure_return_outside(r.__assign({}
,this.get_catastrophe_dict()))}
this.program_state.proc_stack.pop(),e.has_return_value?(this.program_state.proc_has_return_value=!0,this.program_state.proc_return_value=e.return_value):(this.program_state.proc_has_return_value=!1,this.program_state.proc_return_value=void 0),this.program_state.proc_stack_changed=!0}
else this.push_onto_proc_stack(e.proc_id,e.parameters,this.current_frame.target_entity_id,this.current_block.id);
else this.current_frame.current_block=e.block,this.current_block=e.block;
else this.current_frame.current_block=e.block,this.current_block=e.block;
else this.current_frame.current_block=e.block,this.current_block=e.block;
else this.current_frame.current_block=e.block,this.current_block=e.block;
else{var i=e.never_needs_to_yield,n=e.has_value,s=e.value,a=this.current_block;
n&&(this.program_state.expression_return_value=s,this.program_state.has_expression_return_value=!0,void 0==s||a.parent_block||this.util.block.is.procedures_callnoreturn(a)||this.event_bus.runtime_data.block_run_result.send({root_block_id:this.original_identities.interpreter_id,block_id:a.id,result:s}
)),this.current_frame.dynamic_data[this.current_block.id]={}
;
var _=!i&&this.must_yield();
if(0==this.go_next_or_parent()){if(this.pop_stack_or_finish()){this.program_state.proc_stack_changed=!0;
continue}
return _?(this.return_after_final_yield=!0,p.StepResult.yielding):p.StepResult.finished}
if(_)return p.StepResult.yielding}
else{var c=this.util.block.get_first_ancestor_satisfying(this.current_block,this.util.block.is.loop_block),l=this.util.config.get().loop_break_error_type;
if(void 0==c){if("warning"==l){if(this.event_bus.warning.runtime.send({error:this.ohno.warning.tried_to_break_outside_of_loop({block:this.get_catastrophe_dict().block}
)}
),0==this.go_next_or_parent()){if(this.pop_stack_or_finish()){this.program_state.proc_stack_changed=!0;
continue}
return p.StepResult.finished}
continue}
throw this.ohno.user.break_with_bad_parent(r.__assign({}
,this.get_catastrophe_dict()))}
var u=this.current_frame.dynamic_data[c.id].break_cache;
if(this.current_frame.n_warp_parents=u.n_warp_parents,this.current_frame.target_entity_id=u.target_entity_id,this.reset_subtree_state(c),this.current_block=c,this.current_frame.current_block=c,0==this.go_next_or_parent()){if(this.pop_stack_or_finish()){this.program_state.proc_stack_changed=!0;
continue}
return p.StepResult.finished}
}
}
}
,t.prototype.get_value=function(t,e){if(void 0==t||null==t)throw this.ohno.system.undefined_or_null_block(r.__assign({}
,this.get_catastrophe_dict(e)));
try{if(this.util.block.is.compiled_block(t)&&d.ATOMIC_BLOCKS[t.type])return t.params[Object.keys(t.params)[0]];
if(this.util.block.is.atomic(t))return t}
catch(i){throw this.ohno.user.error_constructing_value_from_atomic_block(i,r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{param:t}
))}
}
,t.prototype.step_eval_dispatch=function(){var t=this.current_block;
if(t.disabled)return g;
if((this.util.block.is.responder_block(t)||this.util.block.is.lifetime_responder_type(t.type))&&!this.util.block.is.when(t))return this.eval_child_or_done(t,o.EvalChild,!0);
if(this.util.block.is.event_block(t))return this.eval_event();
if(this.util.block.is.cond_block(t))return this.eval_cond();
if(this.util.block.is.logic_empty(t))return{kind:o.Done,has_value:!0,value:!1,never_needs_to_yield:!0}
;
if(this.util.block.is.domain_block(t))return this.eval_domain();
if(this.util.block.is.break(t))return o.Break;
if(this.util.block.is.repeat_forever(t))return this.eval_repeat_template(this.eval_repeat_forever);
if(this.util.block.is.repeat_n_times(t))return this.eval_repeat_template(this.eval_repeat_n_times);
if(this.util.block.is.traverse_number(t))return this.eval_repeat_template(this.eval_traverse_number);
if(this.util.block.is.traverse_number_value(t))return this.eval_traverse_number_value();
if(this.util.block.is.repeat_forever_until(t))return this.eval_repeat_template(this.eval_repeat_forever_until);
if(this.util.block.is.wait_until(t))return this.eval_wait_until();
if(this.util.block.is.procedures_callreturn(t))return this.eval_procedures_callreturn();
if(this.util.block.is.procedures_defnoreturn(t))return this.eval_procedures_defnoreturn();
if(this.util.block.is.procedures_parameter(t))return this.eval_procedures_parameter();
if(this.util.block.is.procedures_return_value(t))return this.eval_procedures_return_value();
if(this.util.block.is.procedures_callnoreturn(t))return this.eval_procedures_callnoreturn();
if(this.util.block.is.sync_tell(t))return this.eval_sync_tell();
if(this.util.block.is.async_tell(t))return this.eval_async_tell();
if(this.util.block.is.warp(t))return this.eval_warp();
throw y(t,this.ohno.system.unknown_system_error(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{unhandled_block_type:t}
)))}
,t.prototype.eval_child_or_done=function(t,e,i){void 0===i&&(i=!1);
var o=t.child_block[0];
if(void 0==o)return f;
var r=this.get_block_state(t.id);
return b(r,"has_run_child",!1)?f:(r.has_run_child=!0,i&&this.run_mgr.notify_interpreter_body_start(t.type,this.original_identities),{kind:e,block:o}
)}
,t.prototype.eval_cond=function(){var t,e=this.current_block,i=e.child_block;
if(this.util.block.is.controls_if_dropdown(e))t=e.if_dropdown_conditions;
else if(this.util.block.is.controls_if_variable(e)){t=[(v=e).variable_compare_op]}
else t=e.conditions;
var n=i.length,s=t.length;
if(0==n||0==s)return f;
var a=this.get_block_state(e.id);
if(b(a,"done",!1))return f;
var _=b(a,"waiting",!1),c=b(a,"waiting_dropdown",!1),l=b(a,"waiting_variable_value",!1),u=b(a,"branch_n",0);
if(_){a.waiting=!1;
var d=this.consume_previous_expression_value(),p=d.value;
if(0==d.has_value)throw this.ohno.compiler.user.disabled_param(r.__assign({}
,this.get_catastrophe_dict()));
if(p)return a.done=!0,void 0==(O=e.child_block[u])?f:{kind:o.EvalChild,block:O}
;
u+=1,a.branch_n+=1}
if(l){a.waiting_variable_value=!1;
var h=this.consume_previous_expression_value(),g=h.value;
if(0==h.has_value)throw this.ohno.compiler.user.disabled_param(r.__assign({}
,this.get_catastrophe_dict()));
var v=e,m=this.run_mgr.get_variable(v.variable_id,this.metadata.interpreter_id,this.metadata.original_identities.target_entity),y=v.variable_compare_op;
return this.compare_values(m,y,g)?(a.done=!0,void 0==(O=e.child_block[0])?f:{kind:o.EvalChild,block:O}
):(a.done=!0,void 0==(E=e.child_block[1])?f:{kind:o.EvalChild,block:E}
)}
if(c){if(!(void 0!=(T=this.eval_domain()).kind&&T.kind==o.Done))return T;
if(a.waiting_dropdown=!1,T.has_value&&T.value)return a.done=!0,void 0==(O=e.child_block[u])?f:{kind:o.EvalChild,block:O}
;
u+=1,a.branch_n+=1}
for(;
u<n&&u<s;
){var w=t[u];
if(void 0!=i[u]&&void 0!=w){if(this.util.block.is.controls_if_variable(e)){var k=(v=e).variable_compare_value;
if(this.util.block.is.compiled_block(k))return a.waiting_variable_value=!0,{kind:o.EvalArg,block:k}
;
var E;
m=this.run_mgr.get_variable(v.variable_id,this.metadata.interpreter_id,this.metadata.original_identities.target_entity),y=v.variable_compare_op;
return this.compare_values(m,y,k)?(a.done=!0,void 0==(O=e.child_block[0])?f:{kind:o.EvalChild,block:O}
):(a.done=!0,void 0==(E=e.child_block[1])?f:{kind:o.EvalChild,block:E}
)}
if("string"!==typeof w)return a.waiting=!0,{kind:o.EvalArg,block:w}
;
var T,O;
if(a.domain_function=w,!(void 0!=(T=this.eval_domain()).kind&&T.kind==o.Done))return a.waiting_dropdown=!0,T;
if(T.has_value&&T.value)return a.done=!0,void 0==(O=e.child_block[u])?f:{kind:o.EvalChild,block:O}
;
u+=1,a.branch_n+=1}
else u+=1,a.branch_n+=1}
return n==s+1?(a.done=!0,void 0==(E=e.child_block[n-1])?f:{kind:o.EvalChild,block:E}
):f}
,t.prototype.compare_values=function(t,e,i){var o;
switch(e){case">":o=t>i;
break;
case"<":o=t<i;
break;
case"=":o=t==i;
break;
default:o=!1}
return o}
,t.prototype.eval_event=function(){var t=this.current_block,e=this.get_block_state(t.id),i=t.child_block[0];
if(void 0==i)return o.Finish;
if(b(e,"should_reset",!1))return d.EVENT_BLOCKS[t.type]==d.EVENT_BLOCKS.start_as_a_mirror?o.Finish:(this.current_frame.dynamic_data[t.id]={}
,o.Yield);
var r=this.eval_domain();
return void 0!=r.kind&&r.kind==o.Done?r.has_value&&r.value?(e.should_reset=!0,this.run_mgr.notify_interpreter_body_start(t.type,this.original_identities),{kind:o.EvalChild,block:i}
):(this.current_frame.dynamic_data[t.id]={}
,o.Yield):r}
,t.prototype.eval_repeat_template=function(t){var e=this.current_block,i=this.get_block_state(e.id),r=e.child_block[0];
if(void 0==r)return g;
b(i,"first_entry",!0)&&(i.break_cache={n_warp_parents:this.current_frame.n_warp_parents,target_entity_id:this.current_frame.target_entity_id}
,i.first_entry=!1);
var n=b(i,"should_yield",!1);
if(n)return i.should_yield=!1,o.Yield;
var s=t(e,i);
if(void 0!=s)return s;
if(i.should_yield=!0,this.is_inside_warp()&&(this.n_warp_iterations<this.max_warp_iterations_per_interpreter_step&&(this.n_warp_iterations+=1,i.should_yield=!1),!this.deterministic&&!n)){var a=this.warp_tick_start+this.warp_interpreter_millisecond_time_limit<this.run_mgr.wall_clock_now();
i.should_yield=a}
return{kind:o.EvalChild,block:r}
}
,t.prototype.eval_traverse_number_value=function(){var t=this.current_block;
if(this.needs_eval_params()){var e=this.eval_params();
if(void 0!=e)return e}
var i=this.runtime_data.get_arbitrary_data(t.params.owner_id);
return{kind:o.Done,value:i,has_value:!0,never_needs_to_yield:!1}
}
,t.prototype.eval_wait_until=function(){var t=this.current_block,e=this.get_block_state(t.id);
if(this.needs_eval_params()){var i=this.eval_params();
if(void 0!=i)return i}
var r=e.param_meta.args.condition;
return e.param_meta=null,r?f:o.Yield}
,t.prototype.eval_procedures_callreturn=function(){var t=this.current_block,e=this.get_block_state(t.id);
if(b(e,"has_called",!1)){var i=this.program_state,r=i.proc_has_return_value,n=i.proc_return_value;
return{kind:o.Done,has_value:r,value:n,never_needs_to_yield:!1}
}
if(this.needs_eval_params()){var s=this.eval_params();
if(void 0!=s)return s}
var a=e.param_meta.args;
return e.has_called=!0,{kind:o.ProcedureCall,proc_id:t.procedure_name,parameters:a}
}
,t.prototype.eval_procedures_callnoreturn=function(){return this.eval_procedures_callreturn()}
,t.prototype.push_onto_proc_stack=function(t,e,i,o){var n=this.program_state.proc_stack;
if(n.length>this.max_call_stack_size)throw this.ohno.system.stack_overflow(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{procedure_id:t}
));
var s=this.run_mgr.get_procedure(t);
if(void 0==s)throw this.ohno.user.call_undefined_procedure(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{procedure_id:t}
));
var a=this.util.config.get(),_=s.script.source;
a&&this.replaceParametersValue(e,t,i,o,_),n.push(this.empty_stack_frame(t,this.current_frame.target_entity_id,s.script,this.is_inside_warp(),e,s.source_entity_id,s.script.id,this.current_block.id)),this.n_procedure_calls+=1,this.program_state.proc_stack_changed=!0}
,t.prototype.getParameterFiledOrInput=function(t,e,i){return"Variable"===t?{field:e}
:"Audio"===t?{input:e}
:"Actor"===t?{field:e}
:"Style"===t?"kids"===i?{field:e}
:{input:e}
:"List"===t?{input:e}
:"CustomImage"===t?{field:e}
:{}
}
,t.prototype.replaceParametersValue=function(t,e,i,o,n){var s=this.run_mgr.get_procedure_parameters_type(),a=["Variable","Audio","Actor","Style","List","CustomImage"];
for(var _ in t){var c=s[_];
if("?"===t[_]&&c&&a.includes(c)&&(this.event_bus.warning.runtime.send({error:this.ohno.warning.procedure_parameter_illegal(r.__assign(r.__assign(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{procedure_id:e,source_entity_id:i}
),this.getParameterFiledOrInput(c,_,n)),{current_frame:{proc_id:this.current_frame.proc_id,proc_call_bid:this.current_frame.proc_call_bid,proc_parameters:this.current_frame.proc_parameters}
}
))}
),t[_]=NaN),"kids"===n&&"CustomImage"===c&&(t[_]=Number(t[_])),u.validate(t[_])){var l=this.run_mgr.get_style(t[_]),d=this.run_mgr.get_audio(t[_]),p=this.run_mgr.get_variable(t[_],this.original_identities.interpreter_id,this.original_identities.target_entity,null);
null!==p&&"Variable"===c&&(t[_]=p),void 0!==l&&"Style"===c&&(t[_]=l),void 0!==d&&"Audio"===c&&(t[_]=d)}
}
}
,t.prototype.eval_procedures_defnoreturn=function(){var t=this.current_block;
return this.eval_child_or_done(t,o.EvalChild)}
,t.prototype.eval_procedures_parameter=function(){if(this.program_state.proc_stack.length<2)throw this.ohno.user.procedure_parameter_outside(r.__assign({}
,this.get_catastrophe_dict()));
var t=this.current_block;
if(this.needs_eval_params()){var e=this.eval_params();
if(void 0!=e)return e}
var i=this.get_block_state(t.id).param_meta,n=i.args.param_name||"",s=this.current_frame.proc_parameters;
if(n in s==0)throw this.ohno.user.procedure_no_such_parameter(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{args:i.args,param_name:n}
));
var a=s[n];
if(void 0==a)throw this.ohno.user.proc_parameter_without_value(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{args:i.args,param_name:n}
));
return{kind:o.Done,value:a,has_value:!0,never_needs_to_yield:!1}
}
,t.prototype.eval_procedures_return_value=function(){var t=this.current_block;
if(this.needs_eval_params()){var e=this.eval_params();
if(void 0!=e)return e}
var i=this.get_block_state(t.id).param_meta.args.VALUE;
return{kind:o.ProcedureReturn,has_return_value:!0,return_value:i}
}
,t.prototype.eval_sync_tell=function(){var t=this.current_block,e=this.get_block_state(t.id),i=t.child_block[0];
if(void 0==i)return g;
if(b(e,"has_told",!1))return this.current_frame.target_entity_id=e.previous_target,g;
if(this.needs_eval_params()){var r=this.eval_params();
if(void 0!=r)return r}
var n=e.param_meta.args.sprite;
return 0==this.ensure_tell_target_ok(this.current_block.id,n)?g:(e.previous_target=this.current_frame.target_entity_id,e.has_told=!0,this.current_frame.target_entity_id=n,{kind:o.EvalTell,async:!1,block:i}
)}
,t.prototype.eval_async_tell=function(){var t=this,e=this.current_block;
if(e===this.root_block.parent_block)return o.Finish;
var i=this.get_block_state(e.id),r=e.child_block[0];
if(void 0==r)return g;
if(this.needs_eval_params()){var n=this.eval_params();
if(void 0!=n)return n}
var s=i.param_meta.args.sprite;
return 0==this.ensure_tell_target_ok(this.current_block.id,s)||(this.run_mgr.spawn_async_tell_interpreter({typeclass_id:this.original_identities.typeclass_id,interpreter_id:this.original_identities.interpreter_id,target_entity:this.current_frame.target_entity_id,source_map_entity:this.current_frame.source_map_entity,source_map_rbid:this.current_frame.source_map_rbid}
,s,r,this.metadata.group_id,this.is_inside_warp()),this.run_mgr.get_clones_of_entity(s).forEach((function(e){t.run_mgr.spawn_async_tell_interpreter({typeclass_id:t.original_identities.typeclass_id,interpreter_id:t.original_identities.interpreter_id,target_entity:t.current_frame.target_entity_id,source_map_entity:t.current_frame.source_map_entity,source_map_rbid:t.current_frame.source_map_rbid}
,e,r,t.metadata.group_id,t.is_inside_warp())}
))),g}
,t.prototype.ensure_tell_target_ok=function(t,e){var i=this.run_mgr.get_entity_state(e);
if(this.tell_should_ensure_entity_exists){if(i==p.EntityState.Destructing)return this.run_mgr.report_warning(this.ohno.warning.tell_with_destructing_entity({root_block_id:this.current_frame.source_map_rbid,entity_id:this.current_frame.source_map_entity,block_id:t,tell_entity:e}
)),!1;
if(i==p.EntityState.Disposed)return this.run_mgr.report_warning(this.ohno.warning.tell_with_disposed_entity({root_block_id:this.current_frame.source_map_rbid,entity_id:this.current_frame.source_map_entity,block_id:t,tell_entity:e}
)),!1;
if(i==p.EntityState.Unknown)throw this.ohno.user.tell_with_unknown_entity(r.__assign(r.__assign({}
,this.get_catastrophe_dict()),{tell_entity:e}
))}
return!0}
,t.prototype.eval_warp=function(){var t=this.current_block,e=t.child_block[0];
if(void 0==e)return f;
var i=this.get_block_state(t.id);
return b(i,"has_run_child",!1)?(this.current_frame.n_warp_parents-=1,f):(i.has_run_child=!0,this.current_frame.n_warp_parents+=1,{kind:o.EvalWarp,block:e}
)}
,t.prototype.eval_domain=function(){var t=this,e=this.current_block,i=this.get_block_state(e.id),n=b(i,"domain_function",e.type);
if(d.ATOMIC_BLOCKS[n])return{kind:o.Done,has_value:!0,value:e.params[Object.keys(e.params)[0]],never_needs_to_yield:!0}
;
if(this.needs_eval_params()){var s=this.eval_params();
if(void 0!=s)return s}
var a,_=i.param_meta.args,c=b(i,"waiting_on_promise",!1),l=b(i,"promise_resolved",!1),u=b(i,"promise_result",void 0);
if(c)return 0==l?o.Yield:{kind:o.Done,has_value:!0,value:u,never_needs_to_yield:!1}
;
if(void 0==this.domain_functions[n])throw this.ohno.system.missing_domain_function(r.__assign({}
,this.get_catastrophe_dict()));
try{if(w(e))this.run_mgr.get_clones_of_entity(this.current_frame.target_entity_id).forEach((function(e){t.domain_functions[n](_,t.original_identities.interpreter_id,e,{runtime_manager:t.run_mgr,add_user_procedure_call_to_stack:function(e,i,o){t.push_onto_proc_stack(e,o,i,t.current_block.id)}
,get_action_parameter:function(e){if(void 0==t.action_parameters)throw t.ohno.system.unknown_system_error({message:'Could not get parameter in test block "test action parameter"'}
);
return t.action_parameters[e]}
,create_domain_function_error:function(e){var i={client_annotation:e}
;
return void 0!=e.native_error?t.ohno.client.domain_function_error(e.native_error,i):t.ohno.client.domain_function_error(i)}
}
,t.current_block.id,{proc_id:t.current_frame.proc_id||"",proc_call_bid:t.current_frame.proc_call_bid||"",proc_parameters:t.current_frame.proc_parameters}
)}
));
a=this.domain_functions[n](_,this.original_identities.interpreter_id,this.current_frame.target_entity_id,{runtime_manager:this.run_mgr,add_user_procedure_call_to_stack:function(e,i,o){t.push_onto_proc_stack(e,o,i,t.current_block.id)}
,get_action_parameter:function(e){if(void 0==t.action_parameters)throw t.ohno.system.unknown_system_error({message:'Could not get parameter in test block "test action parameter"'}
);
return t.action_parameters[e]}
,create_domain_function_error:function(e){var i={client_annotation:e}
;
return void 0!=e.native_error?t.ohno.client.domain_function_error(e.native_error,i):t.ohno.client.domain_function_error(i)}
}
,this.current_block.id,{proc_id:this.current_frame.proc_id||"",proc_call_bid:this.current_frame.proc_call_bid||"",proc_parameters:this.current_frame.proc_parameters}
)}
catch(g){throw this.extend_domain_function_call_error(g,e.id,e.type,this.current_frame.source_map_rbid,this.current_frame.source_map_entity)}
if(void 0!=a&&Promise.resolve(a)===a){i.waiting_on_promise=!0;
var p=this.current_frame.target_entity_id,h=this.run_mgr.get_thread_lock(p,this.original_identities.interpreter_id),f=this.run_mgr;
return a.then(function(t){i.promise_resolved=!0,i.promise_result=t,h.stop()}
.bind(this),function(i){var o=t.extend_domain_function_call_error(i,e.id,e.type,t.current_frame.source_map_rbid,t.current_frame.source_map_entity);
f.report_error_and_stop(o,"OptiRunner domain function promise result handler")}
.bind(this)),o.Yield}
return void 0==a&&"lists_get_value"==e.type&&this.util.config.get().legacy.lists_get_value_allow_return_undefined?{kind:o.Done,value:void 0,has_value:!0,never_needs_to_yield:!1}
:{kind:o.Done,value:a,has_value:void 0!=a,never_needs_to_yield:!1}
}
,t.prototype.needs_eval_params=function(){var t=this.current_block,e=Object.keys(t.params);
if(0==t.params.length)return!1;
var i=this.get_block_state(t.id),o=i.param_meta;
return null==o||void 0==o?(this.deterministic&&(e=s(e,a)),o={keys:e,n_keys:e.length,n_done:0,values:[],waiting_for_value:!1,args:{}
}
,i.param_meta=o,!0):o.n_keys>=o.n_done}
,t.prototype.eval_params=function(){var t=this.current_block,e=this.get_block_state(t.id).param_meta;
if(e.waiting_for_value){var i=this.consume_previous_expression_value(),n=i.value;
if(0==i.has_value)throw this.ohno.user.procedure_used_return_undefined(r.__assign({}
,this.get_catastrophe_dict()));
e.values.push(n),e.waiting_for_value=!1,e.n_done+=1}
for(;
;
){if(e.n_keys<=e.n_done){for(var s=0;
s<e.n_keys;
s++){var a=e.keys[s],_=e.values[s];
e.args[a]=_}
return}
var c=e.keys[e.n_done],l=t.params[c];
if(this.util.block.is.compiled_block(l)&&l.disabled){var u={}
;
if("traverse_number_value"===l.type&&this.current_frame.proc_call_bid&&(u.proc_id=this.current_frame.proc_id,u.proc_call_bid=this.current_frame.proc_call_bid),"get_answer"===l.type||"get_choice_and_index"===l.type)throw this.ohno.compiler.user.unsupported_in_scene(new Error,r.__assign({}
,this.get_catastrophe_dict(l)));
throw this.ohno.compiler.user.disabled_param(new Error,r.__assign(r.__assign({}
,this.get_catastrophe_dict(l)),u))}
var d=this.get_value(l,t);
if(void 0==d)return e.waiting_for_value=!0,{kind:o.EvalArg,block:l}
;
e.values.push(d),e.n_done+=1}
}
,t.prototype.next_block=function(){var t=this.current_block;
return void 0!=t.next_block?t.next_block:void 0!=t.parent_block?t.parent_block:void 0}
,t.prototype.must_yield=function(){return this.run_mgr.current_interpreter_must_yield(this.original_identities.interpreter_id,this.metadata.group_id)}
,t.prototype.go_next_or_parent=function(){var t=this.next_block();
return void 0!=t&&(this.current_frame.current_block=t,this.current_block=t,!0)}
,t.prototype.pop_stack_or_finish=function(){return this.program_state.proc_stack.pop(),void 0!=m(this.program_state.proc_stack)}
,t.prototype.get_block_state=function(t){var e=this.current_frame.dynamic_data[t];
return void 0==e&&(e={}
,this.current_frame.dynamic_data[t]=e),e}
,t.prototype.reset_subtree_state=function(t){for(var e=this.util.block.ast_block_ids(t),i=0;
i<e.length;
i++){var o=e[i];
this.current_frame.dynamic_data[o]={}
}
}
,t.prototype.consume_previous_expression_value=function(){if(0==this.program_state.has_expression_return_value)return{has_value:!1,value:void 0}
;
this.program_state.has_expression_return_value=!1;
var t=this.program_state.expression_return_value;
return this.program_state.expression_return_value=void 0,{has_value:!0,value:t}
}
,t.prototype.get_current_stack=function(){for(var t=this.program_state.proc_stack,e=[],i=0;
i<t.length;
i++){var o=t[i];
e.push({interpreter_id:this.original_identities.interpreter_id,source_entity_id:o.source_map_entity,source_map_rbid:o.source_map_rbid,block_id:o.current_block.id,proc_parameters:n(o.proc_parameters),proc_id:o.proc_id===h?void 0:o.proc_id}
)}
return e}
,t.prototype.get_catastrophe_dict=function(t){var e=t||this.current_block;
return{source_map_rbid:this.current_frame.source_map_rbid,source_entity_id:this.current_frame.source_map_entity,block:e,block_id:void 0==e?void 0:e.id,block_type:void 0==e?void 0:e.type}
}
,t.prototype.empty_state=function(t,e){return{proc_stack:[this.empty_stack_frame(h,t,this.root_block,e)],proc_stack_changed:!1,has_expression_return_value:!1,expression_return_value:void 0,proc_has_return_value:!1,proc_return_value:void 0}
}
,t.prototype.empty_stack_frame=function(t,e,i,o,r,n,s,a){for(var _=this.util.block.ast_block_ids(i),c={}
,l=0;
l<_.length;
l++){c[_[l]]={}
}
return{proc_id:t,proc_parameters:r||{}
,root_block:i,current_block:i,dynamic_data:{}
,target_entity_id:e,source_map_entity:n||this.original_identities.source_map_entity,source_map_rbid:s||this.original_identities.source_map_rbid,proc_call_bid:a,is_warped:o,n_warp_parents:0}
}
,t.prototype.extend_domain_function_call_error=function(t,e,i,o,r){var n={block_id:e,block_type:i,source_map_rbid:o,source_entity_id:r,interpreter_id:this.original_identities.interpreter_id,interpreter_stack:this.get_current_stack()}
;
return t instanceof l.Catastrophe?(t.annotation=t.annotation||{}
,c(t.annotation,n),t):this.ohno.system.unknown_error_in_domain_function_call(t,n)}
,t}
();
function m(t){if(0!=t.length)return t[t.length-1]}
function y(t,e){return e}
function b(t,e,i){var o=t[e];
return void 0==o?(t[e]=i,i):o}
function w(t){return"sync_tell"===t.type||!!t.parent_block&&w(t.parent_block)}
e.DebugRunner=v}
