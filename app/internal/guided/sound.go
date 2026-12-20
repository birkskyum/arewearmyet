package guided

import (
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strings"
	"time"

	tea "charm.land/bubbletea/v2"

	"github.com/birkskyum/arewearmyet/app/internal/audio"
	"github.com/birkskyum/arewearmyet/app/internal/report"
	"github.com/birkskyum/arewearmyet/app/internal/tools"
)

// part is one sound the test plays while the microphones record, either a tone on one speaker or a
// pitch on both.
type part struct {
	label string
	pitch float64
	// side is audio.Left or audio.Right, or -1 for both speakers.
	side    int
	seconds float64
}

// The test tone on each side shows that speaker works, and three pitches on both show what the
// microphones pick up from low to high.
var parts = []part{
	{"the left speaker", audio.Pitch, audio.Left, 1.5},
	{"the right speaker", audio.Pitch, audio.Right, 1.5},
	{"a low tone", 300, -1, 1},
	{"a middle tone", 1000, -1, 1},
	{"a high tone", 3000, -1, 1},
}

// partMsg says a part finished playing, and what the microphones recorded of it.
type partMsg struct {
	at    int
	heard audio.Heard
	// noise is the recording's level with nothing playing, before the sound began.
	noise int
	err   error
}

// playPart plays one part at half volume while the microphones record, and looks for its
// pitch in the recording.
func playPart(dir string, at int) tea.Cmd {
	return func() tea.Msg {
		p := parts[at]
		restore := tools.AtHalfVolume()
		defer restore()
		recording, err := tools.Record(filepath.Join(dir, fmt.Sprintf("heard-%d.wav", at)))
		if err != nil {
			return partMsg{at: at, err: err}
		}
		time.Sleep(500 * time.Millisecond)
		sound := audio.Both(p.pitch, p.seconds)
		if p.side >= 0 {
			sound = audio.Tone(p.side, p.seconds)
		}
		file := filepath.Join(dir, "tone.wav")
		if err = os.WriteFile(file, sound, 0o600); err == nil {
			err = tools.Play(file, 6*time.Second)
		}
		time.Sleep(300 * time.Millisecond)
		samples := audio.Samples(recording.Stop())
		return partMsg{at: at, heard: audio.HearAt(samples, p.pitch), noise: audio.Quietest(samples), err: err}
	}
}

// speakers is the sound test. The speakers play known tones and the microphones record them at the
// same moment. A tone found in the recording shows that the speaker made it and that the microphone
// picked it up, so both are measured with nobody listening. The owner is asked only when the
// recording holds none of the tones, which can be either end's doing.
type speakers struct {
	run   *report.Run
	dir   string
	phase string // intro, playing, result, silent, problem, note
	at    int
	heard []audio.Heard
	// noise is the quietest the microphones were with nothing playing.
	noise int
	err   error
	ask   choice
	// note takes the owner's own words when none of the answers fits.
	note line
	// handsOff is set when the round is the automatic tests alone. The tones then start by themselves
	// and a result that measured fine goes on by itself.
	handsOff bool
	over     bool
}

func newSpeakers(run *report.Run, dir string) *speakers {
	return &speakers{run: run, dir: dir, phase: "intro", heard: make([]audio.Heard, len(parts)), note: line{prompt: "What did you hear? (Enter when done)"}}
}

func (s *speakers) name() string        { return "Sound" }
func (s *speakers) done() bool          { return s.over }
func (s *speakers) alone(handsOff bool) { s.handsOff = handsOff }

func (s *speakers) start() tea.Cmd {
	if s.handsOff && s.phase == "intro" {
		return s.play()
	}
	return nil
}

func (s *speakers) keys() string {
	switch s.phase {
	case "intro":
		return "Enter to start · s to skip"
	case "playing":
		return "Playing and listening…"
	case "result":
		if s.handsOff {
			return "Goes on by itself in a moment · p if something sounded wrong to you · r to play them again"
		}
		return "Enter to go on · p if something sounded wrong to you · r to play them again"
	case "note":
		return "Type, then Enter"
	}
	return choiceKeys
}

func (s *speakers) left() audio.Heard  { return s.heard[0] }
func (s *speakers) right() audio.Heard { return s.heard[1] }

// heardTone says whether the microphones clearly picked up any of the sounds, which shows
// they work.
func (s *speakers) heardTone() bool {
	for _, heard := range s.heard {
		if heard.Clearly() {
			return true
		}
	}
	return false
}

// balance says how the two sides compared at the microphones, when both were heard. The
// microphones sit closer to one speaker on some machines, so a difference here is something
// to look into, not a verdict.
func (s *speakers) balance() string {
	louder, quieter, difference, heard := s.sides()
	switch {
	case !heard:
		return ""
	case difference < 3:
		return "both sides about equally loud at the microphones"
	}
	return fmt.Sprintf("the %s side %.0f dB louder than the %s at the microphones", louder, difference, quieter)
}

// uneven is how far apart the two sides have to be before it is worth a second look. That is half
// as loud to the ear, and more than where the microphones sit usually explains.
const uneven = 6

// sides compares the two speakers as the microphones heard them, when both were heard.
func (s *speakers) sides() (louder, quieter string, difference float64, heard bool) {
	left, right := s.left(), s.right()
	if !left.Clearly() || !right.Clearly() || left.Level == 0 || right.Level == 0 {
		return "", "", 0, false
	}
	// From the levels as they are shown, so that the difference is the one a reader works out
	difference = math.Round(audio.Decibels(left.Level)) - math.Round(audio.Decibels(right.Level))
	louder, quieter = "left", "right"
	if difference < 0 {
		louder, quieter, difference = "right", "left", -difference
	}
	return louder, quieter, difference, true
}

// evidence is what the microphones made of the two speakers.
func (s *speakers) evidence() string {
	side := func(h audio.Heard) string {
		if !h.Clearly() {
			return "not heard"
		}
		return fmt.Sprintf("heard at %.0f dB", audio.Decibels(h.Level))
	}
	text := "by the microphones at half volume, left speaker " + side(s.left()) + ", right speaker " + side(s.right())
	if balance := s.balance(); balance != "" {
		text += ", " + balance
	}
	return text
}

// pickup is what the microphones recorded of each pitch, and their noise.
func (s *speakers) pickup() string {
	var tones []string
	for at, p := range parts {
		if p.side >= 0 {
			continue
		}
		name := fmt.Sprintf("%.0f Hz", p.pitch)
		if s.heard[at].Clearly() {
			tones = append(tones, fmt.Sprintf("%s at %.0f dB", name, audio.Decibels(s.heard[at].Level)))
		} else {
			tones = append(tones, name+" not picked up")
		}
	}
	text := "the speakers at half volume recorded as " + strings.Join(tones, ", ") + fmt.Sprintf(", and noise with nothing playing %.0f dB", audio.Decibels(s.noise))
	if volume, muted, ok := tools.InputVolume(); ok {
		text += fmt.Sprintf(", input volume %d%%", int(volume*100+0.5))
		if muted {
			text += ", muted"
		}
	}
	return text
}

// measure writes what the recording shows as results. Each speaker that was heard works, and
// microphones that heard anything work.
func (s *speakers) measure() {
	switch left, right := s.left().Clearly(), s.right().Clearly(); {
	case left && right:
		// Both play, which is what the check asks. A side well below the other is said, and can be handed
		// to an agent. It is a quiet speaker, or only where the microphones sit
		if _, quieter, difference, _ := s.sides(); difference >= uneven {
			look := fmt.Sprintf("The %s speaker measures %.0f dB quieter than the other.", quieter, difference)
			s.run.Set("speakers", report.Works, report.Measured, s.evidence(), look+" That is worth a listen, as it can be where the microphones sit, or a speaker that plays too quietly.")
			s.run.Flag("speakers", look)
			break
		}
		s.run.Set("speakers", report.Works, report.Measured, s.evidence(), "")
	case left:
		s.run.Set("speakers", report.Partial, report.Measured, s.evidence(), "Only the left speaker was heard by the microphones.")
	case right:
		s.run.Set("speakers", report.Partial, report.Measured, s.evidence(), "Only the right speaker was heard by the microphones.")
	}
	if s.heardTone() {
		s.run.Set("microphones", report.Works, report.Measured, s.pickup(), "")
	}
}

func (s *speakers) play() tea.Cmd {
	s.phase, s.at, s.noise = "playing", 0, -1
	s.heard = make([]audio.Heard, len(parts))
	return playPart(s.dir, 0)
}

func (s *speakers) update(msg tea.Msg) tea.Cmd {
	switch msg := msg.(type) {
	case partMsg:
		if s.phase != "playing" || msg.at != s.at {
			return nil
		}
		s.heard[msg.at], s.err = msg.heard, msg.err
		if s.noise < 0 || msg.noise < s.noise {
			s.noise = msg.noise
		}
		if s.at++; s.at < len(parts) && msg.err == nil {
			return playPart(s.dir, s.at)
		}
		if s.heardTone() {
			s.measure()
			s.phase = "result"
			if s.handsOff {
				return tea.Tick(2*linger, func(time.Time) tea.Msg { return goOnMsg{"Sound"} })
			}
			return nil
		}
		// Nothing of it in the recording, so the speakers were silent, or the microphones deaf
		s.phase = "silent"
		s.ask = choice{question: "The microphones recorded none of the tones, so this can't be measured. Did you hear them?",
			options: []string{"Yes, on the left and on the right", "Only on the left", "Only on the right", "No, nothing", "Play them again"}}
	case goOnMsg:
		if msg.name == "Sound" && s.phase == "result" {
			s.over = true
		}
	case tea.KeyPressMsg:
		switch s.phase {
		case "intro":
			switch msg.String() {
			case "enter", "space":
				return s.play()
			case "s":
				s.over = true
			}
		case "result":
			switch msg.String() {
			case "enter", "space":
				s.over = true
			case "r":
				return s.play()
			case "p":
				s.phase = "problem"
				s.ask = choice{question: "What sounded wrong?",
					options: []string{"The left is louder than the right", "The right is louder than the left", "Distorted or crackling", "Much too quiet", "Something else", "Nothing after all"}}
			}
		case "silent":
			// The owner heard the speakers, so the silence in the recording is the microphones'
			deaf := func() {
				s.run.Set("microphones", report.Broken, report.Measured, "the speakers played at half volume and the owner heard them, but the recording holds none of it", "")
			}
			switch s.ask.update(msg) {
			case 0:
				s.run.Set("speakers", report.Works, report.Owner, "the microphones recorded nothing, so the speakers couldn't be measured", "")
				deaf()
				s.over = true
			case 1:
				s.run.Set("speakers", report.Partial, report.Owner, "the microphones recorded nothing, so the speakers couldn't be measured", "Only the left speaker plays.")
				deaf()
				s.over = true
			case 2:
				s.run.Set("speakers", report.Partial, report.Owner, "the microphones recorded nothing, so the speakers couldn't be measured", "Only the right speaker plays.")
				deaf()
				s.over = true
			case 3:
				s.run.Set("speakers", report.Broken, report.Owner, "the microphones recorded nothing, so the speakers couldn't be measured", "No sound from the speakers.")
				s.over = true
			case 4:
				return s.play()
			}
		case "problem":
			heard := func(note string) {
				s.run.Set("speakers", report.Partial, report.Owner, s.evidence(), note)
				s.over = true
			}
			switch s.ask.update(msg) {
			case 0:
				heard("Both speakers play, but the left is louder than the right.")
			case 1:
				heard("Both speakers play, but the right is louder than the left.")
			case 2:
				heard("The speakers sound distorted or crackle.")
			case 3:
				heard("The speakers are much too quiet at half volume.")
			case 4:
				s.phase = "note"
			case 5:
				s.phase = "result"
			}
		case "note":
			if s.note.update(msg) {
				s.run.Set("speakers", report.Partial, report.Owner, s.evidence(), s.note.value())
				s.over = true
			}
		}
	}
	return nil
}

func (s *speakers) view(width, height int) string {
	mark := func(heard audio.Heard, label string) string {
		if heard.Clearly() {
			return good.Render("  ✓ ") + fmt.Sprintf("%-18s heard at %.0f dB", label, audio.Decibels(heard.Level))
		}
		return bad.Render("  ✗ ") + fmt.Sprintf("%-18s not heard", label)
	}
	switch s.phase {
	case "intro":
		return wrap("Now the sound. The speakers play a few tones, first on the left, then on the right, then low, middle and high on both, while the microphones record. The test finds the tones in the recording, which checks the speakers and the microphones at once, so there is nothing for you to do. The volume is set to half for it and put back after.", width) + "\n\n" + private(width)
	case "playing":
		lines := []string{accent.Render("♪ Playing " + parts[s.at].label), ""}
		for at := 0; at < s.at; at++ {
			lines = append(lines, mark(s.heard[at], parts[at].label))
		}
		return strings.Join(lines, "\n")
	case "silent", "problem":
		return s.ask.view(width)
	case "note":
		return s.note.view(width)
	}
	lines := []string{bold.Render("Speakers")}
	lines = append(lines, mark(s.left(), "Left"), mark(s.right(), "Right"))
	if balance := s.balance(); balance != "" {
		lines = append(lines, "    "+wrap(balance, width-4))
	}
	lines = append(lines, "", bold.Render("Microphone"))
	for at, p := range parts {
		if p.side < 0 {
			lines = append(lines, mark(s.heard[at], fmt.Sprintf("%.0f Hz", p.pitch)))
		}
	}
	lines = append(lines, fmt.Sprintf("    noise with nothing playing %.0f dB", audio.Decibels(s.noise)), "",
		wrap("Measured from the recording alone. Only these numbers are sent.", width))
	if s.err != nil {
		lines = append(lines, bad.Render(wrap("The player failed ("+s.err.Error()+").", width)))
	}
	return strings.Join(lines, "\n")
}

// meterMsg is how loud the microphones are right now, during a recording.
type meterMsg struct{ level int }

// recordedMsg says the recording is over.
type recordedMsg struct{ samples []int16 }

type playedMsg struct{ err error }
type recordingErrorMsg struct{}

// Without a usable signal there is no evidence for a pass, even if Enter is
// pressed during playback. Let the owner retry, skip, or confirm silence.
func silentRecording() choice {
	return choice{
		question: "The recording was almost silent. Check the selected microphone, mute and input level.",
		options:  []string{"Try again", "Skip this test", "I couldn't hear my voice"},
	}
}

const audioRetry = "Playback failed. Press Enter to retry or s to skip."

// microphones records a few seconds, measures how loud the recording is, and plays it back made as
// loud as the test tone. A recording is numbers, so its level is the microphone's doing alone. A
// quiet one is the microphone recording quietly, whatever the speakers are set to. Played back at
// the tone's loudness, the owner judges only whether it is clear.
type microphones struct {
	run       *report.Run
	dir       string
	speakers  *speakers
	phase     string // intro, recording, playing, ask, note, record-error, play-error
	recording *tools.Recording
	began     time.Time
	level     int
	// loudest is the level of the recording's loudest fifth of a second, the voice itself.
	loudest int
	// gain is how many times louder it was played back than recorded.
	gain float64
	// input is the microphone's input volume setting, as a note for the result, or "".
	input string
	ask   choice
	// note takes the owner's own words when none of the answers fits.
	note line
	over bool
}

const (
	recordFor = 4 * time.Second
	// Speech this far below full scale is too quiet to use, as the other side of a call would barely
	// hear it. The test tone plays at about -12.
	quietBelow = -40.0
	// Below this the recording holds nothing but the microphone's own noise.
	silentBelow = -60.0
)

func newMicrophones(run *report.Run, dir string) *microphones {
	return &microphones{run: run, dir: dir, phase: "intro", note: line{prompt: "What was it like? (Enter when done)"}}
}

func (m *microphones) name() string   { return "Voice" }
func (m *microphones) start() tea.Cmd { return nil }
func (m *microphones) done() bool     { return m.over }

func (m *microphones) keys() string {
	switch m.phase {
	case "intro", "record-error", "play-error":
		return "Enter to start recording · s to skip"
	case "recording":
		return "Recording…"
	case "playing":
		return "Playing it back…"
	case "note":
		return "Type, then Enter"
	}
	return choiceKeys
}

func (m *microphones) record() tea.Cmd {
	recording, err := recordAudio(filepath.Join(m.dir, "voice.wav"))
	if err != nil {
		m.phase = "record-error"
		return nil
	}
	m.recording, m.began, m.phase, m.level = recording, time.Now(), "recording", 0
	return tickRecording(m.recording, m.began)
}

func (m *microphones) cleanup() {
	if m.recording != nil {
		m.recording.Stop()
		m.recording = nil
	}
}

// Capture the current recording before scheduling the tick. Skipping a step
// can clear the reference while an outstanding tick is still running.
func tickRecording(rec *tools.Recording, began time.Time) tea.Cmd {
	return tea.Tick(100*time.Millisecond, func(time.Time) tea.Msg {
		if rec.EarlyError() != nil {
			return recordingErrorMsg{}
		}
		if time.Since(began) >= recordFor {
			return recordedMsg{samples: audio.Samples(rec.Stop())}
		}
		// The loudness of the last fifth of a second written so far
		samples := audio.Samples(rec.SoFar())
		if len(samples) > audio.Rate/5 {
			samples = samples[len(samples)-audio.Rate/5:]
		}
		return meterMsg{level: audio.Level(samples)}
	})
}

// silent and quiet say what the recording's level means.
func (m *microphones) silent() bool { return audio.Decibels(m.loudest) < silentBelow }
func (m *microphones) quiet() bool  { return !m.silent() && audio.Decibels(m.loudest) < quietBelow }

// measured is the recording's level in words, for the screen and the result.
func (m *microphones) measured() string {
	text := fmt.Sprintf("speech recorded at %.0f dB, where the test tone plays at %.0f dB", audio.Decibels(m.loudest), audio.Decibels(audio.ToneLevel))
	if m.input != "" {
		text += ", " + m.input
	}
	return text
}

// verdict explains the level, which is where a quiet recording's quietness comes from.
func (m *microphones) verdict() string {
	switch {
	case m.silent():
		return "The recording holds almost nothing, so the microphone picked up no voice."
	case m.quiet():
		return fmt.Sprintf("The microphone records quietly. Your voice is %.0f dB below the test tone you heard. That quietness is in the recording itself, so it is the microphone and not the speakers. It was played back %.0f times louder so you can judge how clear it is.",
			audio.Decibels(audio.ToneLevel)-audio.Decibels(m.loudest), m.gain)
	}
	return "The microphone records at a healthy level. If it sounds quiet anywhere, that is the playback volume, not the microphone."
}

func (m *microphones) update(msg tea.Msg) tea.Cmd {
	switch msg := msg.(type) {
	case recordingErrorMsg:
		if m.phase == "recording" {
			m.recording = nil
			m.phase = "record-error"
		}
	case meterMsg:
		if m.phase != "recording" {
			return nil
		}
		m.level = msg.level
		return tickRecording(m.recording, m.began)
	case recordedMsg:
		if m.phase != "recording" {
			return nil
		}
		m.recording = nil
		if len(msg.samples) < audio.Rate/5 {
			m.phase = "record-error"
			return nil
		}
		m.loudest = audio.Loudest(msg.samples)
		boosted, gain := audio.Boost(msg.samples)
		m.gain = gain
		m.input = ""
		if volume, muted, ok := tools.InputVolume(); ok {
			m.input = fmt.Sprintf("input volume %d%%", int(volume*100+0.5))
			if muted {
				m.input += ", muted"
			}
		}
		question := "That was your recording. Is your voice clear?"
		if gain >= 1.5 {
			question = fmt.Sprintf("That was your recording, played %.0f times louder than it was recorded. Is your voice clear?", gain)
		}
		m.ask = choice{question: question, options: []string{"Yes, clear", "Muffled, distorted or noisy", "I can't make out my voice", "Something else", "Record again"}}
		if m.silent() {
			m.ask = silentRecording()
		}
		m.phase = "playing"
		file := filepath.Join(m.dir, "voice-played.wav")
		if err := os.WriteFile(file, audio.WAV(boosted, 1), 0o600); err != nil {
			return func() tea.Msg { return playedMsg{err} }
		}
		return func() tea.Msg { return playedMsg{err: tools.Play(file, recordFor+3*time.Second)} }
	case playedMsg:
		if m.phase != "playing" {
			return nil
		}
		if msg.err != nil {
			m.phase = "play-error"
		} else {
			m.phase = "ask"
		}
	case tea.KeyPressMsg:
		switch m.phase {
		case "intro", "record-error", "play-error":
			switch msg.String() {
			case "enter", "space":
				return m.record()
			case "s":
				m.over = true
			}
		case "ask":
			set := func(state, note string) {
				m.run.Set("microphones", state, report.Owner, m.measured(), note)
				m.over = true
			}
			answer := m.ask.update(msg)
			if m.silent() {
				switch answer {
				case 0:
					m.phase = "intro"
				case 1:
					m.over = true
				case 2:
					set(report.Broken, "No voice can be made out in the recording.")
				}
				return nil
			}
			switch answer {
			case 0:
				// Clear, but a quiet recording is still a microphone that needs its level raised
				if m.quiet() {
					set(report.Partial, fmt.Sprintf("The microphone records quietly, %.0f dB below the test tone. Made louder, the voice is clear.", audio.Decibels(audio.ToneLevel)-audio.Decibels(m.loudest)))
				} else {
					set(report.Works, "")
				}
			case 1:
				set(report.Partial, "The recording is muffled, distorted or noisy.")
			case 2:
				set(report.Broken, "No voice can be made out in the recording.")
			case 3:
				m.phase = "note"
			case 4:
				return m.record()
			}
		case "note":
			if m.note.update(msg) {
				m.run.Set("microphones", report.Partial, report.Owner, m.measured(), m.note.value())
				m.over = true
			}
		}
	}
	return nil
}

// meter draws a loudness bar. Loudness is shown on a log scale, as ears hear it.
func meter(level, width int) string {
	filled := 0
	if level > 1 {
		filled = int(math.Log10(float64(level)) / math.Log10(20000) * float64(width))
	}
	filled = max(0, min(width, filled))
	return good.Render(strings.Repeat("█", filled)) + soft.Render(strings.Repeat("░", width-filled))
}

func (m *microphones) view(width, height int) string {
	switch m.phase {
	case "record-error":
		return wrap("Recording failed. Check the microphone input. Press Enter to retry or s to skip.", width)
	case "play-error":
		return wrap(audioRetry, width)
	case "intro":
		text := "Your own voice through the microphone. Press Enter, then say a few words in your normal voice. It records four seconds, measures how loud the recording is, and plays it back, so you can hear how clear it is."
		if m.speakers != nil && m.speakers.phase != "intro" && !m.speakers.heardTone() {
			text = "The microphones recorded none of the tones, so here is another way to test them. Press Enter, then say a few words. The bar moves if the microphone hears you."
		}
		return wrap(text, width) + "\n\n" + private(width)
	case "recording":
		left := recordFor - time.Since(m.began)
		return accent.Render(fmt.Sprintf("● Recording, speak now  (%.0f s left)", math.Max(0, left.Seconds()))) + "\n\n" + meter(m.level, min(width, 60)) + "\n\n" + soft.Render("Only on this computer. Not sent.")
	case "playing":
		return accent.Render("▶ Playing your recording back")
	case "note":
		return m.note.view(width)
	}
	return wrap(m.verdict(), width) + "\n\n" + m.ask.view(width) + "\n\n" + soft.Render(wrap("The test measured "+m.measured()+". Only these numbers are sent, not the recording.", width))
}
