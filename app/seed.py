import sys
from datetime import datetime, timezone

from sqlalchemy import func, select

from .database import Base, SessionLocal, engine
from .models import (
    Hackathon,
    HackathonStatus,
    JudgeAssignment,
    Project,
    Review,
    Team,
    TeamMember,
    User,
    UserRole,
)
from .security import hash_password

PASSWORD = "password123"
ORGANIZER_EMAIL = "organizer@hackmate.dev"


def dt(y: int, m: int, d: int, h: int = 9) -> datetime:
    return datetime(y, m, d, h, tzinfo=timezone.utc)


def seed(db) -> dict:
    pw_hash = hash_password(PASSWORD)

    def make_user(name: str, email: str, role: UserRole) -> User:
        user = User(name=name, email=email, password_hash=pw_hash, role=role)
        db.add(user)
        return user

    organizer = make_user("Olga Organizer", ORGANIZER_EMAIL, UserRole.ORGANIZER)
    judges = [
        make_user("Jack Judge", "judge1@hackmate.dev", UserRole.JUDGE),
        make_user("Julia Judge", "judge2@hackmate.dev", UserRole.JUDGE),
        make_user("John Judge", "judge3@hackmate.dev", UserRole.JUDGE),
    ]
    names = [
        "Alex", "Bella", "Chen", "Dana", "Erik", "Fatima",
        "Gleb", "Hana", "Ivan", "Jade", "Kairat", "Lena",
    ]
    people = [
        make_user(f"{n} Participant", f"{n.lower()}@hackmate.dev", UserRole.PARTICIPANT)
        for n in names
    ]
    organizer2 = make_user("Marat Organizer", "organizer2@hackmate.dev", UserRole.ORGANIZER)
    extra_judges = [
        make_user("Jane Judge", "judge4@hackmate.dev", UserRole.JUDGE),
        make_user("Jim Judge", "judge5@hackmate.dev", UserRole.JUDGE),
    ]
    new_names = ["Marat", "Nadia", "Oleg", "Polina", "Ruslan", "Sofia", "Timur", "Zarina"]
    new_people = [
        make_user(f"{n} Participant", f"{n.lower()}@hackmate.dev", UserRole.PARTICIPANT)
        for n in new_names
    ]
    db.flush()

    def make_hackathon(
        title, description, location, start, end, size, status, owner=None
    ) -> Hackathon:
        h = Hackathon(
            title=title,
            description=description,
            location=location,
            start_date=start,
            end_date=end,
            max_team_size=size,
            status=status,
            organizer_id=(owner or organizer).id,
        )
        db.add(h)
        db.flush()
        return h

    def assign(h: Hackathon, assigned: list[User]) -> None:
        for judge in assigned:
            db.add(JudgeAssignment(hackathon_id=h.id, judge_id=judge.id))

    def make_team(h: Hackathon, name: str, members: list[User], project=None, reviews=()) -> Team:
        team = Team(name=name, hackathon_id=h.id)
        team.members = [TeamMember(user_id=u.id, hackathon_id=h.id) for u in members]
        db.add(team)
        db.flush()
        if project:
            title, description, slug = project
            proj = Project(
                team_id=team.id,
                title=title,
                description=description,
                repository_url=f"https://github.com/hackmate-demo/{slug}",
                demo_url=f"https://{slug}.example.com",
            )
            db.add(proj)
            db.flush()
            for judge, score, comment in reviews:
                db.add(Review(project_id=proj.id, judge_id=judge.id, score=score, comment=comment))
        return team

    j1, j2, j3 = judges

    ai = make_hackathon(
        "AI Innovation Hackathon",
        "48 hours to build innovative AI products for education, health and ecology.",
        "Almaty",
        dt(2026, 10, 10),
        dt(2026, 10, 12, 18),
        4,
        HackathonStatus.COMPLETED,
    )
    assign(ai, [j1, j2, j3])
    make_team(
        ai, "Code Warriors", people[0:4],
        ("SmartTutor", "AI tutor that adapts exercises to the student's level.", "smarttutor"),
        [(j1, 10, "Excellent technical implementation"),
         (j2, 9, "Great UX and clear value"),
         (j3, 9, "Solid architecture")],
    )
    make_team(
        ai, "Byte Masters", people[4:7],
        ("EcoRoute", "Route planner that minimises the carbon footprint of a trip.", "ecoroute"),
        [(j1, 8, "Good idea, nice demo"),
         (j2, 9, "Strong data work"),
         (j3, 8, "Needs more tests")],
    )
    make_team(
        ai, "Neural Ninjas", people[7:9],
        ("MedScan AI", "Prototype that pre-screens X-ray images for doctors.", "medscan"),
        [(j1, 7, "Ambitious, unfinished"),
         (j2, 8, "Promising model"),
         (j3, 7, "Demo was unstable")],
    )
    make_team(ai, "Late Starters", [people[9]])

    green = make_hackathon(
        "Green Tech Hackathon",
        "Build technology that helps cities become cleaner and more energy efficient.",
        "Astana",
        dt(2026, 11, 13),
        dt(2026, 11, 15, 18),
        3,
        HackathonStatus.ACTIVE,
    )
    assign(green, [j1, j2])
    make_team(
        green, "Solar Squad", people[0:2],
        ("SunTrack", "Dashboard that shows solar panel output for a whole district.", "suntrack"),
        [(j1, 9, "Very clear dashboard")],
    )
    make_team(green, "Eco Coders", people[4:7])

    fintech = make_hackathon(
        "FinTech Challenge",
        "Create simple and secure financial tools for students and small businesses.",
        "Almaty",
        dt(2026, 12, 10),
        dt(2026, 12, 12, 18),
        5,
        HackathonStatus.UPCOMING,
    )
    assign(fintech, [j3])
    make_team(fintech, "Early Birds", people[10:12])

    j4, j5 = extra_judges
    marat, nadia, oleg, polina, ruslan, sofia, timur, zarina = new_people

    smart = make_hackathon(
        "Smart City Hackathon",
        "Digital tools for traffic, waste and public transport in growing cities.",
        "Shymkent",
        dt(2026, 9, 18),
        dt(2026, 9, 20, 18),
        4,
        HackathonStatus.COMPLETED,
        owner=organizer2,
    )
    assign(smart, [j3, j4, j5])
    make_team(
        smart, "Urban Pulse", [marat, nadia, oleg],
        ("TrafficFlow", "Adaptive traffic lights driven by live camera data.", "trafficflow"),
        [(j3, 9, "Very practical"), (j4, 9, "Clean architecture"), (j5, 10, "Best pitch")],
    )
    make_team(
        smart, "City Hackers", [polina, ruslan],
        ("WasteWatch", "Smart bins that tell the city when they are full.", "wastewatch"),
        [(j3, 9, "Great hardware demo"), (j4, 9, "Realistic business case"), (j5, 10, "Wow effect")],
    )
    make_team(
        smart, "Metro Minds", [sofia, timur, zarina, people[7]],
        ("BusBuddy", "Live bus arrival predictions for small cities.", "busbuddy"),
        [(j3, 8, "Useful"), (j4, 7, "Prediction needs work"), (j5, 8, "Nice UI")],
    )
    make_team(
        smart, "Data Dolphins", [people[0], people[1]],
        ("OpenBudget", "Visual explorer of the city budget for citizens.", "openbudget"),
        [(j3, 6, "Too basic"), (j4, 7, "Good data"), (j5, 6, "Needs polish")],
    )
    make_team(smart, "Quiet Coders", [people[11]])

    edtech = make_hackathon(
        "EdTech Weekend",
        "Tools that make learning easier for school and university students.",
        "Astana",
        dt(2026, 11, 13),
        dt(2026, 11, 15, 18),
        3,
        HackathonStatus.ACTIVE,
        owner=organizer2,
    )
    assign(edtech, [j4, j5])
    make_team(
        edtech, "Learn Loop", [people[2], people[3], people[4]],
        ("FlashMind", "Spaced-repetition flashcards generated from lecture notes.", "flashmind"),
        [(j4, 9, "Great idea")],
    )
    make_team(
        edtech, "Study Buddies", [people[6], people[8]],
        ("NoteSync", "Shared notes that sync across the whole study group.", "notesync"),
        [(j4, 7, "Works, but simple"), (j5, 9, "Smooth experience")],
    )
    make_team(edtech, "Pixel Teachers", [people[9]])

    make_hackathon(
        "Healthcare Hackathon 2027",
        "Prototype digital helpers for clinics, patients and caregivers.",
        "Almaty",
        dt(2027, 1, 20),
        dt(2027, 1, 22, 18),
        4,
        HackathonStatus.UPCOMING,
    )

    web3 = make_hackathon(
        "Web3 Builders Cup",
        "Pairs only: build a small decentralised app in two days.",
        "Astana",
        dt(2027, 2, 12),
        dt(2027, 2, 14, 18),
        2,
        HackathonStatus.UPCOMING,
        owner=organizer2,
    )
    assign(web3, [j5])
    make_team(web3, "Block Pair", [people[10], people[11]])
    make_team(web3, "Solo Chain", [people[8]])

    db.commit()
    return {
        "hackathons": db.scalar(select(func.count(Hackathon.id))),
        "users": db.scalar(select(func.count(User.id))),
    }


def main() -> None:
    if "--reset" in sys.argv:
        Base.metadata.drop_all(bind=engine)
        print("All tables dropped.")
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        if db.scalar(select(User.id).where(User.email == ORGANIZER_EMAIL)):
            print("Seed data already exists - nothing to do. Use --reset to rebuild from scratch.")
            return
        stats = seed(db)

    print(f"Seeded {stats['hackathons']} hackathons and {stats['users']} users.")
    print(f"Logins (password for all: {PASSWORD}):")
    print(f"  organizers: {ORGANIZER_EMAIL}, organizer2@hackmate.dev")
    print("  judges:     judge1@hackmate.dev ... judge5@hackmate.dev")
    print("  players:    alex@hackmate.dev, bella@hackmate.dev, chen@hackmate.dev, marat@hackmate.dev, ...")


if __name__ == "__main__":
    main()
