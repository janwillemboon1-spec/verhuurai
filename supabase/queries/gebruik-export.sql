-- Export: gebruik van tools door leden per maand en per tool (alleen lezen).
SELECT date_trunc('month', datum) AS maand, tool, COUNT(*) AS keer, COUNT(DISTINCT user_id) AS leden
FROM gebruik_leden
GROUP BY 1, 2
ORDER BY 1 DESC, 3 DESC;

-- Leden die deze maand terugkwamen (meer dan één dag een tool gebruikten)
SELECT email, COUNT(DISTINCT datum::date) AS dagen, COUNT(*) AS keer, MAX(datum) AS laatst
FROM gebruik_leden
WHERE datum >= date_trunc('month', NOW())
GROUP BY email
ORDER BY dagen DESC;
