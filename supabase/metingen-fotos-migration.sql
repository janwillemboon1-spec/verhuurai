-- Photo Optimizer als stap op de woningkaart: metingen mag ook type 'fotos' hebben.
-- Eenmalig draaien in de Supabase SQL-editor. Veilig om nogmaals te draaien.
ALTER TABLE metingen DROP CONSTRAINT IF EXISTS metingen_type_check;
ALTER TABLE metingen ADD CONSTRAINT metingen_type_check
  CHECK (type IN ('advertentie', 'fotos', 'reviews', 'prijzen'));
