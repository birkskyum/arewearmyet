package machine

import (
	"strings"
	"testing"
	"time"
)

func TestLinesEndsTheCommandOnceItHasSeenEnough(t *testing.T) {
	var seen []string
	began := time.Now()
	ok := Real().Lines(func(line string) bool {
		seen = append(seen, line)
		return line != "two"
	}, "sh", "-c", "echo one; echo two; exec sleep 8")
	if took := time.Since(began); !ok || strings.Join(seen, " ") != "one two" || took > 4*time.Second {
		t.Errorf("%v, saw %q in %s", ok, seen, took)
	}
	// Everything is handed over where nothing ends it, the last line without its newline too
	seen = nil
	if !Real().Lines(func(line string) bool { seen = append(seen, line); return true }, "printf", "a\nb") || strings.Join(seen, " ") != "a b" {
		t.Errorf("saw %q", seen)
	}
	if Real().Lines(func(string) bool { return true }, "sh", "-c", "echo one; exit 1") {
		t.Error("a command that failed counts as heard out")
	}
	if Real().Lines(func(string) bool { return true }, "no-such-program-here") {
		t.Error("a program that isn't there counts as heard out")
	}
}
