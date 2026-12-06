import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { effectCandidates, effects } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const d1 = getRawD1();
    const [effRes, candRes] = await Promise.all([
      d1.prepare("SELECT * FROM effects ORDER BY category_order, effect_order, name").all(),
      d1.prepare("SELECT * FROM effect_candidates ORDER BY observation_count DESC, name, id").all(),
    ]);

    return NextResponse.json({
      effects: effRes.results ?? [],
      candidates: candRes.results ?? [],
    });
  } catch (error) {
    console.error("Effects GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const db = getDb();
    const now = new Date().toISOString();

    if (action === "save_effect") {
      const id = String(body.id || "");
      if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });
      const detailTemplate = String(body.detailTemplate ?? "");
      const applicationTemplatesJson = JSON.stringify(body.applicationTemplates ?? []);
      const aliasesJson = JSON.stringify(body.aliases ?? []);
      const status = String(body.status || "pending");
      const notes = String(body.notes ?? "");
      const updatePayload: Record<string, unknown> = {
        detailTemplate,
        applicationTemplatesJson,
        aliasesJson,
        isMissingCore: detailTemplate.trim() ? 0 : 1,
        status,
        notes,
        updatedAt: now,
      };
      // 효과 사전 sub-op (포털에서 고치면 dirty = 1 → 자동 채움이 덮지 않음)
      if (body.subOps && typeof body.subOps === "object") {
        updatePayload.subOpsJson = JSON.stringify(body.subOps);
        updatePayload.subOpsDirty = body.subOpsDirty === false ? 0 : 1;
      }
      if (Array.isArray(body.ops)) {
        updatePayload.opsJson = JSON.stringify(body.ops);
        updatePayload.opsDirty = body.opsDirty ? 1 : 0;
      }

      await db
        .update(effects)
        .set(updatePayload)
        .where(eq(effects.id, id));

      return NextResponse.json({ ok: true });
    }

    if (action === "create_effect") {
      const name = String(body.name || "").trim();
      const category = String(body.category || "기타").trim();
      const detailTemplate = String(body.detailTemplate || "").trim();
      if (!name) return NextResponse.json({ error: "missing_name" }, { status: 400 });
      const id = `custom_${Date.now()}`;
      await db.insert(effects).values({
        id,
        name,
        category,
        categoryOrder: 90,
        effectOrder: 999,
        detailTemplate,
        applicationTemplatesJson: "[]",
        aliasesJson: "[]",
        isMissingCore: detailTemplate ? 0 : 1,
        status: detailTemplate ? "in_review" : "pending",
        notes: "관리자 직접 추가",
        updatedAt: now,
      });
      if (body.fromCandidateId) {
        await db
          .update(effectCandidates)
          .set({
            effectId: id,
            kind: "detail",
            decision: "approved",
            updatedAt: now,
          })
          .where(eq(effectCandidates.id, String(body.fromCandidateId)));
      }
      return NextResponse.json({ ok: true, id });
    }

    if (action === "decide_candidates") {
      const ids = Array.isArray(body.candidateIds) ? body.candidateIds.map(String) : [];
      const decision = String(body.decision || "pending");
      const editedTemplate = typeof body.editedTemplate === "string" ? body.editedTemplate : undefined;
      const notes = typeof body.notes === "string" ? body.notes : undefined;

      if (!ids.length) return NextResponse.json({ error: "empty_ids" }, { status: 400 });

      const updateFields: Record<string, unknown> = { decision, updatedAt: now };
      if (editedTemplate !== undefined) updateFields.editedTemplate = editedTemplate;
      if (notes !== undefined) updateFields.notes = notes;

      await db.update(effectCandidates).set(updateFields).where(inArray(effectCandidates.id, ids));

      // When approving candidates, sync approved templates onto parent effect automatically
      if (decision === "approved") {
        const rows = await db.select().from(effectCandidates).where(inArray(effectCandidates.id, ids));
        const byEffect = new Map<string, typeof rows>();
        for (const r of rows) {
          if (r.effectId) {
            const arr = byEffect.get(r.effectId) || [];
            arr.push(r);
            byEffect.set(r.effectId, arr);
          }
        }
        for (const [effId, cands] of byEffect.entries()) {
          const effRows = await db.select().from(effects).where(eq(effects.id, effId)).limit(1);
          const eff = effRows[0];
          if (!eff) continue;

          let detail = eff.detailTemplate;
          let appList: string[] = [];
          try {
            appList = JSON.parse(eff.applicationTemplatesJson || "[]");
          } catch {
            appList = [];
          }

          for (const c of cands) {
            const finalTxt = (c.editedTemplate || c.templateText).trim();
            if (!finalTxt) continue;
            if (c.kind === "detail" && (!detail.trim() || body.overwriteDetail)) {
              detail = finalTxt;
            } else if (c.kind === "application" && !appList.includes(finalTxt)) {
              appList.push(finalTxt);
            }
          }

          await db
            .update(effects)
            .set({
              detailTemplate: detail,
              applicationTemplatesJson: JSON.stringify(appList),
              isMissingCore: detail.trim() ? 0 : 1,
              status: eff.status === "approved" ? "approved" : "in_review",
              updatedAt: now,
            })
            .where(eq(effects.id, effId));
        }
      }

      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === "map_unmapped") {
      const candidateId = String(body.candidateId || "");
      const targetEffectId = String(body.targetEffectId || "");
      if (!candidateId || !targetEffectId) {
        return NextResponse.json({ error: "missing_params" }, { status: 400 });
      }
      const candRows = await db.select().from(effectCandidates).where(eq(effectCandidates.id, candidateId)).limit(1);
      const cand = candRows[0];
      const effRows = await db.select().from(effects).where(eq(effects.id, targetEffectId)).limit(1);
      const eff = effRows[0];
      if (!cand || !eff) return NextResponse.json({ error: "not_found" }, { status: 404 });

      let aliases: string[] = [];
      try {
        aliases = JSON.parse(eff.aliasesJson || "[]");
      } catch {
        aliases = [];
      }
      if (cand.name && cand.name !== eff.name && !aliases.includes(cand.name)) {
        aliases.push(cand.name);
      }
      const nextDetail = eff.detailTemplate.trim()
        ? eff.detailTemplate
        : (cand.editedTemplate || cand.templateText).trim();

      await db
        .update(effectCandidates)
        .set({
          effectId: targetEffectId,
          kind: "detail",
          decision: "merged",
          updatedAt: now,
        })
        .where(eq(effectCandidates.id, candidateId));

      await db
        .update(effects)
        .set({
          aliasesJson: JSON.stringify(aliases),
          detailTemplate: nextDetail,
          isMissingCore: nextDetail ? 0 : 1,
          updatedAt: now,
        })
        .where(eq(effects.id, targetEffectId));

      return NextResponse.json({ ok: true });
    }

    if (action === "apply_typo_fixes") {
      const d1 = getRawD1();
      await d1
        .prepare(
          "UPDATE effect_candidates SET edited_template = suggested_fix, has_typo_hint = 0, updated_at = ? WHERE has_typo_hint = 1 AND suggested_fix != '' AND edited_template = ''"
        )
        .bind(now)
        .run();
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "unknown_action" }, { status: 400 });
  } catch (error) {
    console.error("Effects POST error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
