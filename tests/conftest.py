from pathlib import Path

import pytest

from app import create_app, db


_TESTS_DIR = Path(__file__).parent
_LEGACY_WEB_MODULES = {
    "test_dashboard_metrics.py",
    "test_design_tokens.py",
    "test_edited_at.py",
    "test_layout_proportions.py",
    "test_navigation_structure.py",
    "test_state_tones.py",
    "test_tab_wiring.py",
}
_LEGACY_WEB_CASES = {
    ("test_local_mode.py", "test_local_mode_opens_workspace_and_creates_local_user"),
    ("test_pdf_font_guard.py", "test_container_and_package_declare_a_cjk_font"),
}


def pytest_addoption(parser):
    parser.addoption(
        "--include-legacy-web",
        action="store_true",
        help="Include historical Flask/Jinja tests from the retired Web app.",
    )


def pytest_ignore_collect(collection_path, config):
    # Some archived tests import Web-only modules/resources during collection.
    if not config.getoption("--include-legacy-web"):
        if collection_path.parent == _TESTS_DIR and collection_path.name in _LEGACY_WEB_MODULES:
            return True
    return None


def pytest_collection_modifyitems(config, items):
    if config.getoption("--include-legacy-web"):
        return

    selected, archived = [], []
    for item in items:
        # The client/auth fixtures below exercise the retired HTTP stack.
        uses_web_fixture = {"client", "auth"}.intersection(getattr(item, "fixturenames", ()))
        case = (item.path.name, getattr(item, "originalname", item.name))
        (archived if item.path.parent == _TESTS_DIR and (uses_web_fixture or case in _LEGACY_WEB_CASES)
         else selected).append(item)
    if archived:
        config.hook.pytest_deselected(items=archived)
        items[:] = selected


@pytest.fixture()
def app(tmp_path):
    app = create_app({
        "TESTING": True,
        "LOCAL_MODE": False,
        "WTF_CSRF_ENABLED": False,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
        "SECRET_KEY": "test-key",
        "CREDENTIAL_ENCRYPTION_KEY": "test-credential-key",
        "RATELIMIT_ENABLED": False,
        "ALLOW_PUBLIC_REGISTRATION": True,
        "BOOTSTRAP_FIRST_USER_ADMIN": True,
        "EXPOSE_DEV_EMAIL_LINKS": True,
        "ALLOW_PRIVATE_API_URLS": True,
        "AI_SETTINGS_ADMIN_ONLY": False,
        "MAX_CONTENT_LENGTH": None,
        "MAX_ATTACHMENT_BYTES": None,
        "ALLOW_OPEN_LOCAL_FOLDERS": False,
        "APPEARANCE_UPLOAD_DIR": str(tmp_path / "backgrounds"),
        "ATTACHMENT_UPLOAD_DIR": str(tmp_path / "experiment-files"),
        "AI_UPLOAD_DIR": str(tmp_path / "assistant-files"),
        "KNOWLEDGE_UPLOAD_DIR": str(tmp_path / "knowledge-files"),
        "WEEKLY_REPORT_UPLOAD_DIR": str(tmp_path / "weekly-reports"),
        "BACKUP_DIR": str(tmp_path / "backups"),
    })
    with app.app_context():
        db.create_all()
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth(client):
    class AuthActions:
        def register(self, email="researcher@example.com", password="Password1234", name="研究员"):
            return client.post("/register", data={"name": name, "email": email, "password": password}, follow_redirects=True)

        def login(self, email="researcher@example.com", password="Password1234"):
            return client.post("/login", data={"email": email, "password": password}, follow_redirects=True)

        def logout(self):
            return client.post("/logout", follow_redirects=True)

    return AuthActions()
