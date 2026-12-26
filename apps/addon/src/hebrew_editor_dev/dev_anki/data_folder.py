from pathlib import Path

from hebrew_editor_dev.sandbox.collection import starter_collection

# AnkiWeb names an add-on's folder for its number. It can't be `hebrew_editor` here: this process
# has already imported a package of that name, so Anki would take that one and never start the
# add-on.
ADDON_FOLDER = "1234567890"


def make_data_folder(base: Path) -> None:
    """A folder for `anki -b`, whose one profile holds the starter deck."""
    # Imported here, because importing `aqt` settles which Anki a launch would join, and the caller
    # chooses that first.
    from aqt.profiles import ProfileManager

    base.mkdir(parents=True)
    # Without these, Anki's first start stops at a dialog that asks for a language, and each start
    # asks AnkiWeb for updates.
    profiles = ProfileManager(base)
    profiles.setupMeta()
    # First, because Anki names the profile it makes in this language.
    profiles.setLang("en_US")
    profile = profiles.profiles()[0]
    profiles.load(profile)
    profiles.set_update_check(False)
    profiles.set_check_for_addon_updates(False)
    profiles.save()

    profile_folder = base / profile
    profile_folder.mkdir(exist_ok=True)
    starter_collection(profile_folder).close()


def addon_path(base: Path) -> Path:
    return base / "addons21" / ADDON_FOLDER
