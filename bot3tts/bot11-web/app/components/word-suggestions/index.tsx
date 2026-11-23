"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { cn } from "@/components/ui";

interface WordSuggestion {
  from: string;
  to: string;
}

interface WordSuggestionsProps {
  value: string;
  onSelect: (suggestion: WordSuggestion) => void;
  languagePair: "dangme-english" | "english-dangme";
  className?: string;
  disabled?: boolean;
}

export default function WordSuggestions({
  value,
  onSelect,
  languagePair,
  className,
  disabled = false,
}: WordSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<WordSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const [corpusData, setCorpusData] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    // Load dangme_corpus.json from the backend
    fetch("/api/dangme_corpus")
      .then((res) => res.json())
      .then(setCorpusData)
      .catch(() => setCorpusData(null));
  }, []);

  // Generate suggestions based on the input value and language pair
  useEffect(() => {
    if (!corpusData || !value.trim()) {
      setSuggestions([]);
      return;
    }

    const searchText = value.toLowerCase().trim();
    let suggestions: WordSuggestion[] = [];

    if (languagePair === "dangme-english") {
      const dangmeToEnglish = corpusData.dangme_to_english || {};
      for (const [dangme, english] of Object.entries(dangmeToEnglish)) {
        if (dangme.toLowerCase().includes(searchText) ||
            (typeof english === 'string' && english.toLowerCase().includes(searchText))) {
          if (dangme.toLowerCase().startsWith(searchText)) {
            suggestions.unshift({ from: dangme, to: english as string });
          } else {
            suggestions.push({ from: dangme, to: english as string });
          }
        }
      }
    } else {
      const englishToDangme = corpusData.english_to_dangme || {};
      for (const [english, dangme] of Object.entries(englishToDangme)) {
        if (english.toLowerCase().includes(searchText) ||
            (typeof dangme === 'string' && dangme.toLowerCase().includes(searchText))) {
          if (english.toLowerCase().startsWith(searchText)) {
            suggestions.unshift({ from: english, to: dangme as string });
          } else {
            suggestions.push({ from: english, to: dangme as string });
          }
        }
      }
    }

    setSuggestions(suggestions.slice(0, 5));
    setIsOpen(suggestions.length > 0);
    setActiveIndex(-1);
  }, [value, languagePair, corpusData]);

  // Handle click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((prev) => Math.max(prev - 1, -1));
        break;
      case "Enter":
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < suggestions.length) {
          onSelect(suggestions[activeIndex]);
          setIsOpen(false);
        }
        break;
      case "Escape":
        setIsOpen(false);
        break;
    }
  };

  const handleSuggestionClick = (suggestion: WordSuggestion) => {
    onSelect(suggestion);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {isOpen && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-md border border-line bg-surface shadow-lg">
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              className={cn(
                "w-full rounded-sm px-3 py-2 text-left text-sm transition-colors",
                "hover:bg-accent/10",
                i === activeIndex ? "bg-accent/20 text-accent" : "text-fg",
              )}
              onClick={() => handleSuggestionClick(s)}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span className="font-mono text-xs text-muted">
                {s.from}
              </span>
              <span className="ml-2 text-muted/70">
                → {s.to}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}