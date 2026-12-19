# Micro Sprint — Five-Second Sports

Original fan-made microgame homage. Not affiliated with any publisher.

Nightcourt Gym hosts a set of five-second sports rounds. DJ Rio calls a one-word command. Finish the job before the timer.

## How to run

From the repository root:

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000/games/](http://localhost:8000/games/).

ES modules need HTTP. Opening the file directly may fail in some browsers.

## How to play

- **Play Stage:** 4 charge bars. Random rounds from the current speed pool. Speed up after 6 clears and again after 11. After 14 clears, face the boss **Ring Bout**.
- **Practice:** pick any of the 25 rounds and a level (1–3). On phones the practice list is a large tap grid.
- **Win** if you finish the objective before time runs out. **Lose** on a miss or timeout.
- A miss costs one charge bar. Zero bars ends the stage.

### Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | Arrow keys or WASD | On-screen D-pad or swipe |
| Action | Space, Z, or Enter | ACTION button or tap the canvas |
| Mute | Sound button | Sound button |

## Rounds

Speed 1: Lane Stroke, Stack Steady, Rope Timing, Ramp Leap, Court Rally, Timber Split, Green Putt, Bar Lift, Sky Bell, Apple Aim

Speed 2: High Shot, Pyramid Drop, Track Hurdles, Glove Catch, Snow Gate, Net Guard, Net Spike, Ice Sweep

Speed 3: Stay Aloft, Circle Throw, Contact Hit, Street Board, Pin Pickup, Cloud Climb

Boss: Ring Bout

All art is drawn with canvas shapes. Sound is original Web Audio beeps.
