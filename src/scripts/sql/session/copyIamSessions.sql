-- Once, when the table has just been made: copy the live sessions from iam.session, so nobody is signed out by the move.
DO $copy_sessions$
BEGIN
  IF to_regclass('iam.session') IS NOT NULL THEN
    IF has_table_privilege('iam.session', 'SELECT') THEN
      INSERT INTO flashcards.session (sid, sess, expire)
      SELECT sid, sess, expire FROM iam.session WHERE expire > NOW();
    END IF;
  END IF;
END
$copy_sessions$;
