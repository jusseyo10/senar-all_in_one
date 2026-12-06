import sqlite3,json,sys
db=sqlite3.connect(sys.argv[1]); db.row_factory=sqlite3.Row
q=lambda s:[dict(r) for r in db.execute(s)]
def pj(v,fb):
    try: return json.loads(v) if isinstance(v,str) and v else fb
    except Exception: return fb
heroes=q("SELECT * FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name")
forms=q("SELECT id, hero_id, form, image_path, base_stats_json, transcendence_json, potentials_json FROM hero_forms ORDER BY hero_id, form")
skills=q("SELECT id, form_id, hero_id, sort_order, slot, kind, name, cooldown_seconds, awakening_gauge_cost, icon_path, components_json, raw_excerpt, micro_ops_json, micro_ops_dirty, micro_ops_comment FROM hero_skills ORDER BY sort_order")
for h in heroes:
    h['forms']=[f for f in forms if f['hero_id']==h['id']]; h['skills']=[s for s in skills if s['hero_id']==h['id']]
gs=q("SELECT * FROM gear_sets ORDER BY id")
for g in gs: g['two_set_stats']=pj(g.get('two_set_stats_json'),{}); g['four_set_stats']=pj(g.get('four_set_stats_json'),{})
acc=q("SELECT * FROM accessories ORDER BY category, base_name, grade DESC")
for a in acc: a['base_stats']=pj(a.get('base_stats_json'),{}); a['parsed_stats']=pj(a.get('parsed_stats_json'),{})
pets=q("SELECT * FROM pets ORDER BY rarity, name")
for p in pets: p['cheer_stats']=pj(p.get('cheer_stats_json'),{}); p['skill_levels']=pj(p.get('skill_levels_json'),{})
json.dump({'heroes':heroes,'gearSets':gs,'accessories':acc,'pets':pets,'effects':q("SELECT * FROM effects"),'decks':q("SELECT * FROM decks ORDER BY updated_at DESC, id")},open(sys.argv[2],'w'),ensure_ascii=False)
