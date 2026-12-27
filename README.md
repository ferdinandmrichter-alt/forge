# Forge

Trainings-App für den Homebildschirm: Gewichte, Pausen-Timer, Laufintervalle mit Ansagen, Kurven, Monatskalender mit Muster, Übungen mit animierter Figur, eigene Workouts, Essens-Checkliste und Einkaufsliste.

- `index.html`, `style.css`, `app.js`: die App, ohne Build-Schritte
- `uebungen.js`: Übungssammlung, Trainingsvorlagen, Laufstufen und Animationen
- `config.js`: Adresse und öffentlicher Schlüssel der Datenbank (niemals service_role)
- `supabase/schema.sql`: Tabellen, Schutzregeln, Einladungscodes
- `sw.js`: Start ohne Netz. Neue Versionen kommen beim nächsten Öffnen mit Internet an
- `tests/test_forge.py`: automatische Tests

## Einrichten

1. Supabase-Projekt in der EU anlegen, `supabase/schema.sql` im SQL Editor ausführen. Das Ergebnis zeigt den Startcode für das erste Konto (Betreiber).
2. Authentication: „Allow new users to sign up“ an, „Confirm email“ aus, Passwort mindestens 8 Zeichen. Site URL = Adresse der App.
3. Project URL und öffentlichen Schlüssel in `config.js` eintragen.
4. GitHub Pages: Branch `main`, Ordner `/`.
5. In Forge mit dem Startcode registrieren. Danach lassen sich unter Konto Familie und Freunde einladen.

Schrift: Systemschrift, sonst Inter (SIL Open Font License). `vendor/supabase.js`: siehe Lizenz daneben.

Stimme beim Laufen (`stimme/`): erstellt mit elevenlabs.io, nicht für kommerzielle Nutzung.
