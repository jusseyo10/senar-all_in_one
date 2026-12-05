-- 실베스타 각성 스킬1·2 아이콘 (나무위키 '실베 아이콘 (1)/(2)'). 빈 칸에만 적용.
UPDATE hero_skills SET icon_path='/image/skills/namu_kr-sylvesta-awk-skill1.webp' WHERE coalesce(icon_path,'')='' AND name='번뇌의 단죄' AND form_id IN (SELECT f.id FROM hero_forms f JOIN heroes h ON h.id=f.hero_id WHERE h.name='실베스타' AND f.form='각성');
UPDATE hero_skills SET icon_path='/image/skills/namu_kr-sylvesta-awk-skill2.webp' WHERE coalesce(icon_path,'')='' AND name='재기의 일격' AND form_id IN (SELECT f.id FROM hero_forms f JOIN heroes h ON h.id=f.hero_id WHERE h.name='실베스타' AND f.form='각성');
