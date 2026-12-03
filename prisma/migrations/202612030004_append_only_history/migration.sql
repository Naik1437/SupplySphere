-- Audit and inspection history may never be edited or removed, including by the application role or the schema owner.
CREATE FUNCTION prevent_append_only_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append only', TG_TABLE_NAME;
END;
$$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON "Audit" FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON "Audit" FOR EACH STATEMENT EXECUTE FUNCTION prevent_append_only_mutation();
CREATE TRIGGER inspection_append_only BEFORE UPDATE OR DELETE ON "Inspection" FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
CREATE TRIGGER inspection_no_truncate BEFORE TRUNCATE ON "Inspection" FOR EACH STATEMENT EXECUTE FUNCTION prevent_append_only_mutation();

-- An idempotency record is written once: its result may be filled in a single time and never changed or deleted.
CREATE FUNCTION guard_operation_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Operation records cannot be deleted';
  END IF;
  IF OLD.result IS NOT NULL OR NEW."key" <> OLD."key" OR NEW.fingerprint <> OLD.fingerprint THEN
    RAISE EXCEPTION 'Operation records are write once';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER operation_write_once BEFORE UPDATE OR DELETE ON "Operation" FOR EACH ROW EXECUTE FUNCTION guard_operation_record();
