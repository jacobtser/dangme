import UIKit

/// Dangme Keyboard (iOS) — v1.3
/// QWERTY with ɛ and ɔ always visible, long-press vowel variations with slide selection,
/// a ?123 page with every vowel variation plus punctuation and all common currencies,
/// a categorized emoji page (Recents, skin tones, family/ZWJ emoji), Dangme⇄English
/// suggestions with faint meanings, light/dark themes, cowry icon and a pinned bottom row.
class KeyboardViewController: UIInputViewController {

    // MARK: - Data

    struct Entry: Decodable {
        let d: String
        let e: String
        let t: String?
    }
    struct SuggestionsFile: Decodable {
        let entries: [Entry]
    }
    struct MatchItem {
        let entry: Entry
        let mainIsDangme: Bool
        let score: Int
    }

    private var entries: [Entry] = []
    private var entriesReady = false
    private var composing: String = ""
    private var shift = false
    private var caps = false
    private var chartCaps = false
    private var searchGeneration = 0
    private var suggestionWorkItem: DispatchWorkItem?
    private let suggestionDebounceSeconds: Double = 0.10

    // Input-type adaptation (read defensively with String(describing:) so no enum-name
    // compile risk across Swift/iOS SDK versions).
    private var returnKeyTitle = "↵"
    private var suppressSuggestionMeanings = false

    private enum Page { case letters, symbols, emoji }
    private var page: Page = .letters
    private var emojiCategory = 0  // 0 = Recents

    // MARK: - Layout data (7 Dangme vowels, each with its own variations/intonations)

    private let row1 = ["q","w","e","r","t","y","u","i","o","p"]
    private let row2 = ["a","s","d","f","g","h","j","k","l"]
    private let row3 = ["z","x","c","v","b","n","m"]
    // Only the two Dangme special vowels. ŋ is intentionally not included.
    private let specialRow = ["ɛ","ɔ"]

    private let numberRow = ["1","2","3","4","5","6","7","8","9","0"]
    // $ lives only in currencyRow; symbolRow uses ~ instead (no duplicate $).
    private let symbolRow = ["@","#","~","%","&","*","-","+","(",")"]
    private let punctuationRow = ["?","!","'","\"",":",";","/","\\","_","="]
    // Standard Unicode currency symbols: Ghana cedi, Nigeria naira, CFA franc, rand,
    // dollar, euro, pound, cent — all eight preserved.
    private let currencyRow = ["₵","₦","₣","R","$","€","£","¢"]
    private let vowelBases = ["a","e","ɛ","i","o","ɔ","u"]

    private let minimumTouch: CGFloat = 44

    // Recents is the first tab. The rest are the original categorized set.
    private let emojiCategoryLabels = ["🕘","😀","👤","🐻","🍎","🚗","⚽","💡","🏳️"]
    private let emojiCategories: [[String]] = [
        [], // Recents — filled from UserDefaults at runtime
        ["😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤨","😐","😑","😶","🙄","😏","😒","😞","😔","😟","😕","🙁","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","😬","🧐","🤓","😎","🥳","😴","🤤","😪","😵","🤕","🤢","🤮","🤧","🥴","🤠","🤡"],
        ["👋","🤚","🖐","✋","🖖","👌","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","💪","🦾","✍","💅","👀","👁","👂","👃","👄","👅","💋","💌","💕","💞","💓","💗","💖","💝","💘","💚","💙","💜","🖤","🤍","💔","❣","💥","💫","💦","💨","🎉","🎊",
         "👨‍👩‍👧‍👦","👩‍👩‍👧‍👦","👨‍👨‍👧‍👦","👨‍👩‍👧","👨‍👩‍👦","👩‍👩‍👧","👨‍👨‍👦","👩‍👧‍👦","👨‍👦‍👦","👩‍👩‍👦",
         "👩‍❤️‍👨","👨‍❤️‍👩","👩‍💻","👨‍💻","🧑‍💻","👨‍🚀","👩‍🚀","👨‍⚕️","👩‍⚕️","👨‍🎓","👩‍🎓","👨‍🏫","👩‍🏫","👨‍🍳","👩‍🍳","👨‍🔧","👩‍🔧","👨‍✈️","👩‍✈️","👨‍🌾","👩‍🌾","👨‍🔬","👩‍🔬","👨‍🎤","👩‍🎤","🧑‍🏭","🧑‍🌾"],
        ["🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🐔","🐧","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🐛","🐜","🐞","🐢","🐙","🐠","🐟","🐬","🐳","🐋","🦈","🐊","🐆","🐘","🦏","🐫","🦒","🐎","🐖","🐑","🐐","🐓","🐕","🐈","🐁","🐀","🐃","🐂","🐄","🐅","🦌","🐇","🦔","🌱","🌿","🍀","🌳","🌲","🌴","🌵","🌷","🌸","🌺","🌻","🌹","🌼","🌾","🍁","🍂","🍃"],
        ["🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🥑","🍆","🥕","🌽","🥒","🧄","🧅","🥔","🍞","🧀","🥩","🍗","🍖","🍔","🌭","🍕","🥪","🌮","🌯","🥙","🍜","🍲","🍛","🍣","🍱","🍚","🍝","🍤","🍥","🍢","🍡","🍦","🍰","🧁","🍪","🍫","☕","🍵","🧋","🍺","🍻","🥂","🍷","🥃","🥤"],
        ["🚗","🚕","🚙","🚌","🚑","🚒","🚓","🚲","🛵","🏍","🚀","✈","🛫","🛬","🚢","⛵","🏝","🏖","🏔","⛰","🌋","🗻","🏙","🏘","🏠","🏡","🏢","🏥","🏦","🏫","🏰","⛪","🕌","🛕","⛩","🎡","🎢","🎪","🎭","🗺","🧭"],
        ["⚽","🏀","🏈","⚾","🎾","🏐","🏓","🏸","🥊","🥋","⛳","🎯","🎮","🎲","🎨","🎬","🎤","🎧","🎼","🎹","🥁","🎸","🎺","🎻","🧩","🧠","💡","🔮","🎁","🎈","🎊"],
        ["💻","🖥","📱","⌨","🖨","💾","💿","📀","📷","📸","🎥","📺","📻","⏰","⏳","⌛","🔋","🔌","🔦","🕯","🔑","🔒","🔓","🔨","🔧","⚙","🛠","🧰","📚","📖","📝","✏","🖊","📌","📎","📁","📂","✂","📅","📈","📉","💰","💳","💎","⚖","🚩","🏳","🏴","🏁"],
        ["🇬🇭","🇳🇬","🇺🇸","🇬🇧","🇫🇷","🇩🇪","🇨🇳","🇯🇵","🇰🇷","🇮🇳","🇧🇷","🇿🇦","🇰🇪","🇪🇬","🇲🇦","🇩🇿","🇪🇹","🇨🇮","🇸🇳","🇨🇲","🇺🇬","🇹🇿","🇿🇲","🇿🇼","🇦🇴","🇬🇲","🇸🇱","🇱🇷","🇷🇼","🇧🇯","🇹🇬"]
    ]

    // Emoji that accept Fitzpatrick skin-tone modifiers (single person/body glyphs).
    // ZWJ families are intentionally excluded because modifiers must be applied per person.
    private let skinToneModifiers = ["🏻","🏼","🏽","🏾","🏿"]
    private let skinToneBases: Set<String> = [
        "👋","🤚","🖐","✋","🖖","👌","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝",
        "👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🙏","💪","🦾","✍","💅",
        "👀","👂","👃","👄","👅","👶","🧒","👦","👧","👨","👩","🧑","👴","👵","🧓",
        "🙍","🙎","🙅","🙆","💁","🙋","🧏","🙇","🤦","🤷","💇","💆","🦱","👱","🧔",
        "👨‍🦰","👩‍🦰","👨‍🦱","👩‍🦱","👨‍🦳","👩‍🦳","👨‍🦲","👩‍🦲","🧗","🏃","🚶","🧘","🛀","🛌"
    ]

    private let recentsDefaultsKey = "dangme.keyboard.emoji.recents"
    private let recentsMax = 24
    private lazy var recentEmojis: [String] = {
        let saved = UserDefaults.standard.array(forKey: self.recentsDefaultsKey) as? [String] ?? []
        return Array(saved.prefix(self.recentsMax))
    }()

    private let variations: [String: [String]] = [
        "a": ["a","à","á","ã","ã̀","ã́","ā","ã̄"],
        "A": ["A","À","Á","Ã","Ã̀","Ã́","Ā","Ã̄"],
        "e": ["e","è","é","ē"],
        "E": ["E","È","É","Ē"],
        "ɛ": ["ɛ","ɛ̀","ɛ́","ɛ̃","ɛ̃̀","ɛ̃́","ɛ̄","ɛ̃̄"],
        "Ɛ": ["Ɛ","Ɛ̀","Ɛ́","Ɛ̃","Ɛ̃̀","Ɛ̃́","Ɛ̄","Ɛ̃̄"],
        "i": ["i","ì","í","ĩ","ĩ̀","ĩ́","ī","ĩ̄"],
        "I": ["I","Ì","Í","Ĩ","Ĩ̀","Ĩ́","Ī","Ĩ̄"],
        "o": ["o","ò","ó","ō"],
        "O": ["O","Ò","Ó","Ō"],
        "ɔ": ["ɔ","ɔ̀","ɔ́","ɔ̃","ɔ̃̀","ɔ̃́","ɔ̄","ɔ̃̄"],
        "Ɔ": ["Ɔ","Ɔ̀","Ɔ́","Ɔ̃","Ɔ̃̀","Ɔ̃́","Ɔ̄","Ɔ̃̄"],
        "u": ["u","ù","ú","ũ","ũ̀","ṹ","ū","ũ̄"],
        "U": ["U","Ù","Ú","Ũ","Ũ̀","Ṹ","Ū","Ũ̄"],
    ]

    // MARK: - UI

    private let rootStack = UIStackView()
    private var suggestionsContainer: UIView?
    private let suggestionsLabel = UILabel()
    private let meaningLabel = UILabel()
    private let candidatesScroll = UIScrollView()
    private let candidatesStack = UIStackView()
    private let keysScroll = UIScrollView()
    private let keysStack = UIStackView()
    // Pinned bottom row lives outside keysScroll so it is always visible.
    private let bottomScroll = UIScrollView()
    private let bottomStack = UIStackView()
    private var heightConstraint: NSLayoutConstraint?

    private var variationPopup: UIView?
    private var variationButtons: [UIButton] = []
    private var variationSelectedIndex: Int = -1
    private var variationValues: [String] = []

    // MARK: - Theme

    private var isDark: Bool { traitCollection.userInterfaceStyle == .dark }
    private var colBg: UIColor { isDark ? UIColor(red:0.075,green:0.063,blue:0.043,alpha:1) : UIColor(red:0.976,green:0.957,blue:0.922,alpha:1) }
    private var colSurface: UIColor { isDark ? UIColor(red:0.11,green:0.09,blue:0.063,alpha:1) : .white }
    private var colKey: UIColor { isDark ? UIColor(red:0.141,green:0.114,blue:0.078,alpha:1) : .white }
    private var colKeyAction: UIColor { isDark ? UIColor(red:0.2,green:0.161,blue:0.118,alpha:1) : UIColor(red:0.945,green:0.91,blue:0.851,alpha:1) }
    private var colText: UIColor { isDark ? UIColor(red:0.969,green:0.945,blue:0.902,alpha:1) : UIColor(red:0.145,green:0.114,blue:0.082,alpha:1) }
    private var colSubtle: UIColor { isDark ? UIColor(red:0.722,green:0.663,blue:0.588,alpha:1) : UIColor(red:0.427,green:0.373,blue:0.306,alpha:1) }
    private var colAccent: UIColor { isDark ? UIColor(red:0.894,green:0.718,blue:0.353,alpha:1) : UIColor(red:0.706,green:0.38,blue:0.184,alpha:1) }
    private var colBorder: UIColor { isDark ? UIColor(red:0.275,green:0.227,blue:0.173,alpha:1) : UIColor(red:0.847,green:0.776,blue:0.671,alpha:1) }
    private var colMeaning: UIColor { isDark ? UIColor(red:0.659,green:0.6,blue:0.518,alpha:1) : UIColor(red:0.541,green:0.478,blue:0.392,alpha:1) }

    // MARK: - Lifecycle

    /// Required for the system globe / keyboard-switch key. UIKit exposes this
    /// as a read-only property, so it must be overridden rather than assigned.
    override var needsInputModeSwitchKey: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        heightConstraint = view.heightAnchor.constraint(equalToConstant: 336)
        heightConstraint?.priority = .defaultHigh
        heightConstraint?.isActive = true
        buildUI()
        applyTheme()
        refreshInputTraits()
        loadSuggestionsAsync()
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        refreshInputTraits()
        if isNumericInputType() { page = .symbols }
        updateKeyboardHeight()
        rebuildKeys()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: { [weak self] _ in
            self?.updateKeyboardHeight()
        }, completion: { [weak self] _ in
            self?.updateKeyboardHeight()
        })
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        applyTheme()
        updateKeyboardHeight()
        if previousTraitCollection?.userInterfaceStyle != traitCollection.userInterfaceStyle {
            rebuildKeys()
            renderCandidates([], query: composing)
        }
    }

    override func textWillChange(_ textInput: UITextInput?) {
        // composing state is driven by our own buffer
    }

    override func textDidChange(_ textInput: UITextInput?) {
        refreshInputTraits()
    }

    // MARK: - Input traits (safe, public API only)

    /// Reads enum values as strings so the code compiles regardless of Obj-C enum import style.
    private func isNumericInputType() -> Bool {
        let raw = String(describing: textDocumentProxy.keyboardType).lowercased()
        let numericTokens = ["numberpad", "decimalpad", "numbersandpunctuation", "asciicapablenumbersandpunctuation"]
        return numericTokens.contains { raw.contains($0) }
    }

    private func resolvedReturnKeyTitle() -> String {
        let raw = String(describing: textDocumentProxy.returnKeyType).lowercased()
        if raw.contains("search") { return "Search" }
        if raw.contains("send") { return "Send" }
        if raw.contains("done") { return "Done" }
        if raw.contains("next") { return "Next" }
        if raw.contains("return") { return "Return" }
        if raw.contains("go") { return "Go" }
        return "↵"
    }

    /// iOS normally disables third-party keyboards for secure text fields, so we never probe
    /// `secureTextEntry` with KVC or private APIs. This is a purely defensive heuristic based
    /// on public proxy context: masked-character-only text, or an empty context with a
    /// password-style Done return key. In those cases the faint meaning line is suppressed.
    private func contextSuggestsSensitiveInput() -> Bool {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        let after = textDocumentProxy.documentContextAfterInput ?? ""
        let combined = before + after
        if !combined.isEmpty {
            let maskedChars: [Character] = ["•","∘","*","●"]
            let masked = combined.filter { maskedChars.contains($0) }
            if masked.count >= 4 && masked.count == combined.count { return true }
        }
        let rt = String(describing: textDocumentProxy.returnKeyType).lowercased()
        return rt.contains("done") && combined.isEmpty && !textDocumentProxy.hasText
    }

    private func refreshInputTraits() {
        let newReturn = resolvedReturnKeyTitle()
        let sensitive = contextSuggestsSensitiveInput()
        let changed = newReturn != returnKeyTitle || sensitive != suppressSuggestionMeanings
        returnKeyTitle = newReturn
        suppressSuggestionMeanings = sensitive
        if changed { rebuildKeys() }
    }

    /// Auto-capitalize at the start of a field or after sentence-ending punctuation + space.
    private func shouldAutoCapitalize() -> Bool {
        guard let ctx = textDocumentProxy.documentContextBeforeInput else { return true }
        let trimmed = ctx.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let last = trimmed.last else { return true }
        if ".!?".contains(last) { return true }
        return false
    }

    // MARK: - Adaptive height

    private func updateKeyboardHeight() {
        let screen = UIScreen.main.bounds
        let windowHeight = view.window?.bounds.height ?? screen.height
        let available = min(screen.height, max(240, windowHeight))
        let landscape = screen.width > screen.height
        let target: CGFloat
        if available >= 900 { target = landscape ? 300 : 360 }
        else if available >= 700 { target = landscape ? 280 : 336 }
        else { target = landscape ? 260 : 312 }
        let h = min(target, max(260, available - 60))
        heightConstraint?.constant = h
        let w = view.bounds.width > 0 ? view.bounds.width : preferredContentSize.width
        preferredContentSize = CGSize(width: w, height: h)
    }

    // MARK: - UI construction

    private func buildUI() {
        view.backgroundColor = colBg
        rootStack.axis = .vertical
        rootStack.spacing = 6
        rootStack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(rootStack)
        NSLayoutConstraint.activate([
            rootStack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 4),
            rootStack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -4),
            rootStack.topAnchor.constraint(equalTo: view.topAnchor, constant: 4),
            rootStack.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -4),
        ])

        let sugContainer = UIView()
        sugContainer.layer.cornerRadius = 10
        sugContainer.translatesAutoresizingMaskIntoConstraints = false
        sugContainer.tag = 900
        suggestionsContainer = sugContainer
        let sugStack = UIStackView()
        sugStack.axis = .vertical
        sugStack.spacing = 2
        sugStack.translatesAutoresizingMaskIntoConstraints = false
        sugContainer.addSubview(sugStack)
        NSLayoutConstraint.activate([
            sugStack.leadingAnchor.constraint(equalTo: sugContainer.leadingAnchor, constant: 8),
            sugStack.trailingAnchor.constraint(equalTo: sugContainer.trailingAnchor, constant: -8),
            sugStack.topAnchor.constraint(equalTo: sugContainer.topAnchor, constant: 6),
            sugStack.bottomAnchor.constraint(equalTo: sugContainer.bottomAnchor, constant: -6),
        ])

        suggestionsLabel.text = "Suggestions (loading…)"
        suggestionsLabel.font = UIFont.systemFont(ofSize: 11, weight: .medium)
        sugStack.addArrangedSubview(suggestionsLabel)

        candidatesScroll.showsHorizontalScrollIndicator = false
        candidatesScroll.translatesAutoresizingMaskIntoConstraints = false
        candidatesScroll.heightAnchor.constraint(equalToConstant: 48).isActive = true
        candidatesStack.axis = .horizontal
        candidatesStack.spacing = 6
        candidatesStack.alignment = .center
        candidatesStack.translatesAutoresizingMaskIntoConstraints = false
        candidatesScroll.addSubview(candidatesStack)
        NSLayoutConstraint.activate([
            candidatesStack.leadingAnchor.constraint(equalTo: candidatesScroll.contentLayoutGuide.leadingAnchor),
            candidatesStack.trailingAnchor.constraint(equalTo: candidatesScroll.contentLayoutGuide.trailingAnchor),
            candidatesStack.topAnchor.constraint(equalTo: candidatesScroll.contentLayoutGuide.topAnchor),
            candidatesStack.bottomAnchor.constraint(equalTo: candidatesScroll.contentLayoutGuide.bottomAnchor),
            candidatesStack.heightAnchor.constraint(equalTo: candidatesScroll.frameLayoutGuide.heightAnchor),
        ])
        sugStack.addArrangedSubview(candidatesScroll)

        meaningLabel.text = ""
        meaningLabel.font = UIFont.systemFont(ofSize: 12)
        meaningLabel.numberOfLines = 1
        sugStack.addArrangedSubview(meaningLabel)

        rootStack.addArrangedSubview(sugContainer)
        sugContainer.backgroundColor = colSurface

        // Only scrolling content goes in keysScroll. The bottom row is pinned separately.
        keysScroll.translatesAutoresizingMaskIntoConstraints = false
        keysScroll.showsVerticalScrollIndicator = false
        keysScroll.showsHorizontalScrollIndicator = false
        keysStack.axis = .vertical
        keysStack.spacing = 4
        keysStack.distribution = .fill
        keysStack.translatesAutoresizingMaskIntoConstraints = false
        keysScroll.addSubview(keysStack)
        NSLayoutConstraint.activate([
            keysStack.leadingAnchor.constraint(equalTo: keysScroll.contentLayoutGuide.leadingAnchor),
            keysStack.trailingAnchor.constraint(equalTo: keysScroll.contentLayoutGuide.trailingAnchor),
            keysStack.topAnchor.constraint(equalTo: keysScroll.contentLayoutGuide.topAnchor),
            keysStack.bottomAnchor.constraint(equalTo: keysScroll.contentLayoutGuide.bottomAnchor),
            keysStack.widthAnchor.constraint(greaterThanOrEqualTo: keysScroll.frameLayoutGuide.widthAnchor),
        ])
        rootStack.addArrangedSubview(keysScroll)

        // Pinned, always-visible bottom row (horizontally scrollable on narrow screens).
        bottomScroll.translatesAutoresizingMaskIntoConstraints = false
        bottomScroll.showsHorizontalScrollIndicator = false
        bottomScroll.showsVerticalScrollIndicator = false
        bottomScroll.heightAnchor.constraint(equalToConstant: 48).isActive = true
        bottomStack.axis = .horizontal
        bottomStack.spacing = 4
        bottomStack.distribution = .fill
        bottomStack.translatesAutoresizingMaskIntoConstraints = false
        bottomScroll.addSubview(bottomStack)
        NSLayoutConstraint.activate([
            bottomStack.leadingAnchor.constraint(equalTo: bottomScroll.contentLayoutGuide.leadingAnchor),
            bottomStack.trailingAnchor.constraint(equalTo: bottomScroll.contentLayoutGuide.trailingAnchor),
            bottomStack.topAnchor.constraint(equalTo: bottomScroll.contentLayoutGuide.topAnchor),
            bottomStack.bottomAnchor.constraint(equalTo: bottomScroll.contentLayoutGuide.bottomAnchor),
            bottomStack.heightAnchor.constraint(equalTo: bottomScroll.frameLayoutGuide.heightAnchor),
            bottomStack.widthAnchor.constraint(greaterThanOrEqualTo: bottomScroll.frameLayoutGuide.widthAnchor),
        ])
        rootStack.addArrangedSubview(bottomScroll)

        rebuildKeys()
        renderCandidates([], query: "")
    }

    private func applyTheme() {
        view.backgroundColor = colBg
        if let sug = rootStack.arrangedSubviews.first(where: { $0.tag == 900 }) {
            sug.backgroundColor = colSurface
        }
        suggestionsLabel.textColor = colSubtle
        meaningLabel.textColor = colMeaning
    }

    // MARK: - Pages

    private func rebuildKeys() {
        dismissVariationPopup()
        keysStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        bottomStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        suggestionsContainer?.isHidden = (page != .letters)
        switch page {
        case .symbols: buildSymbolsPage()
        case .emoji: buildEmojiPage()
        case .letters: buildLettersPage()
        }
    }

    private func installBottomRow(_ row: UIStackView) {
        bottomStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        bottomStack.addArrangedSubview(row)
    }

    private func buildLettersPage() {
        keysStack.addArrangedSubview(makeRow(keys: row1, letters: true))
        keysStack.addArrangedSubview(makeRow(keys: row2, letters: true))
        keysStack.addArrangedSubview(makeRow3())
        keysStack.addArrangedSubview(makeSpecialRow())
        installBottomRow(makeLettersBottomRow())
    }

    private func buildSymbolsPage() {
        keysStack.addArrangedSubview(makeRow(keys: numberRow, letters: false, exact: true))
        keysStack.addArrangedSubview(makeRow(keys: symbolRow, letters: false, exact: true))
        keysStack.addArrangedSubview(makeRow(keys: punctuationRow, letters: false, exact: true))
        keysStack.addArrangedSubview(makeRow(keys: currencyRow, letters: false, exact: true))
        keysStack.addArrangedSubview(makeChartHeaderRow())
        keysStack.addArrangedSubview(makeVariationChart())
        installBottomRow(makeSymbolsBottomRow())
    }

    private func buildEmojiPage() {
        let tabsScroll = UIScrollView()
        tabsScroll.translatesAutoresizingMaskIntoConstraints = false
        tabsScroll.showsHorizontalScrollIndicator = false
        tabsScroll.heightAnchor.constraint(equalToConstant: 48).isActive = true

        let tabs = UIStackView()
        tabs.axis = .horizontal
        tabs.spacing = 4
        tabs.distribution = .fillEqually
        tabs.translatesAutoresizingMaskIntoConstraints = false
        tabsScroll.addSubview(tabs)
        NSLayoutConstraint.activate([
            tabs.leadingAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.leadingAnchor),
            tabs.trailingAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.trailingAnchor),
            tabs.topAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.topAnchor),
            tabs.bottomAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.bottomAnchor),
            tabs.heightAnchor.constraint(equalTo: tabsScroll.frameLayoutGuide.heightAnchor),
            tabs.widthAnchor.constraint(greaterThanOrEqualTo: tabsScroll.frameLayoutGuide.widthAnchor),
        ])
        for (i, label) in emojiCategoryLabels.enumerated() {
            let b = makeKeyButton(title: label, action: true)
            b.titleLabel?.font = UIFont.systemFont(ofSize: 20)
            b.accessibilityLabel = (i == 0) ? "Recents" : "Emoji category \(i)"
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            b.tag = 1000 + i
            b.backgroundColor = (i == emojiCategory) ? colAccent : colKeyAction
            b.addTarget(self, action: #selector(emojiCategoryTapped(_:)), for: .touchUpInside)
            tabs.addArrangedSubview(b)
        }
        keysStack.addArrangedSubview(tabsScroll)
        keysStack.addArrangedSubview(makeEmojiGrid())
        installBottomRow(makeEmojiBottomRow())
    }

    @objc private func symbolsTapped() { page = .symbols; rebuildKeys() }
    @objc private func emojiTapped() { page = .emoji; rebuildKeys() }
    @objc private func abcTapped() { page = .letters; rebuildKeys() }
    @objc private func chartCaseTapped() { chartCaps.toggle(); rebuildKeys() }
    @objc private func emojiCategoryTapped(_ sender: UIButton) {
        emojiCategory = sender.tag - 1000
        rebuildKeys()
    }

    private func makeRow(keys: [String], letters: Bool, exact: Bool = false) -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fillEqually
        for k in keys {
            let label = letters ? applyCase(k) : k
            let b = makeKeyButton(title: label, action: false)
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            if exact {
                b.addTarget(self, action: #selector(exactKeyTapped(_:)), for: .touchUpInside)
            } else {
                b.addTarget(self, action: #selector(keyTapped(_:)), for: .touchUpInside)
            }
            if variations[label] != nil { attachVariation(to: b, base: label) }
            row.addArrangedSubview(b)
        }
        return row
    }

    private func makeSpecialRow() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill
        row.addArrangedSubview(flexibleSpacer())
        for k in specialRow {
            let label = applyCase(k)
            let b = makeKeyButton(title: label, action: false, accent: true)
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: 88).isActive = true
            b.addTarget(self, action: #selector(keyTapped(_:)), for: .touchUpInside)
            if variations[label] != nil { attachVariation(to: b, base: label) }
            row.addArrangedSubview(b)
        }
        row.addArrangedSubview(flexibleSpacer())
        return row
    }

    private func makeRow3() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill
        let shiftTitle = caps ? "CAPS" : (shift ? "SHIFT" : "shift")
        let shiftBtn = makeKeyButton(title: shiftTitle, action: true)
        shiftBtn.addTarget(self, action: #selector(shiftTapped), for: .touchUpInside)
        shiftBtn.widthAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
        row.addArrangedSubview(shiftBtn)

        let letters = UIStackView()
        letters.axis = .horizontal
        letters.spacing = 4
        letters.distribution = .fillEqually
        for k in row3 {
            let label = applyCase(k)
            let b = makeKeyButton(title: label, action: false)
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            b.addTarget(self, action: #selector(keyTapped(_:)), for: .touchUpInside)
            if variations[label] != nil { attachVariation(to: b, base: label) }
            letters.addArrangedSubview(b)
        }
        row.addArrangedSubview(letters)

        let back = makeKeyButton(title: "⌫", action: true)
        back.addTarget(self, action: #selector(backspaceTapped), for: .touchUpInside)
        back.widthAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
        row.addArrangedSubview(back)
        return row
    }

    private func makeLettersBottomRow() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill

        let numbers = makeKeyButton(title: "?123", action: true)
        numbers.addTarget(self, action: #selector(symbolsTapped), for: .touchUpInside)
        numbers.widthAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
        row.addArrangedSubview(numbers)

        let emoji = makeKeyButton(title: "😀", action: true)
        emoji.addTarget(self, action: #selector(emojiTapped), for: .touchUpInside)
        emoji.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(emoji)

        let comma = makeKeyButton(title: ",", action: false)
        comma.addTarget(self, action: #selector(exactKeyTapped(_:)), for: .touchUpInside)
        comma.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(comma)

        let space = makeKeyButton(title: "space", action: true)
        space.addTarget(self, action: #selector(spaceTapped), for: .touchUpInside)
        space.widthAnchor.constraint(greaterThanOrEqualToConstant: 72).isActive = true
        row.addArrangedSubview(space)

        let dot = makeKeyButton(title: ".", action: false)
        dot.addTarget(self, action: #selector(exactKeyTapped(_:)), for: .touchUpInside)
        dot.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(dot)

        let ret = makeKeyButton(title: returnKeyTitle, action: true)
        ret.addTarget(self, action: #selector(returnTapped), for: .touchUpInside)
        ret.widthAnchor.constraint(greaterThanOrEqualToConstant: 64).isActive = true
        row.addArrangedSubview(ret)
        return row
    }

    private func makeSymbolsBottomRow() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill

        let abc = makeKeyButton(title: "ABC", action: true)
        abc.addTarget(self, action: #selector(abcTapped), for: .touchUpInside)
        abc.widthAnchor.constraint(greaterThanOrEqualToConstant: 56).isActive = true
        row.addArrangedSubview(abc)

        let emoji = makeKeyButton(title: "😀", action: true)
        emoji.addTarget(self, action: #selector(emojiTapped), for: .touchUpInside)
        emoji.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(emoji)

        let comma = makeKeyButton(title: ",", action: false)
        comma.addTarget(self, action: #selector(exactKeyTapped(_:)), for: .touchUpInside)
        comma.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(comma)

        let space = makeKeyButton(title: "space", action: true)
        space.addTarget(self, action: #selector(spaceTapped), for: .touchUpInside)
        space.widthAnchor.constraint(greaterThanOrEqualToConstant: 64).isActive = true
        row.addArrangedSubview(space)

        let dot = makeKeyButton(title: ".", action: false)
        dot.addTarget(self, action: #selector(exactKeyTapped(_:)), for: .touchUpInside)
        dot.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(dot)

        let back = makeKeyButton(title: "⌫", action: true)
        back.addTarget(self, action: #selector(backspaceTapped), for: .touchUpInside)
        back.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(back)

        let ret = makeKeyButton(title: returnKeyTitle, action: true)
        ret.addTarget(self, action: #selector(returnTapped), for: .touchUpInside)
        ret.widthAnchor.constraint(greaterThanOrEqualToConstant: 64).isActive = true
        row.addArrangedSubview(ret)
        return row
    }

    private func makeChartHeaderRow() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill
        row.alignment = .center
        let label = UILabel()
        label.text = chartCaps ? "Vowel variations — CAPITALS" : "Vowel variations — tap to insert"
        label.font = UIFont.systemFont(ofSize: 11, weight: .medium)
        label.textColor = colSubtle
        row.addArrangedSubview(label)

        let toggle = makeKeyButton(title: chartCaps ? "AA" : "Aa", action: true)
        toggle.addTarget(self, action: #selector(chartCaseTapped), for: .touchUpInside)
        toggle.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(toggle)

        let emoji = makeKeyButton(title: "😀", action: true)
        emoji.addTarget(self, action: #selector(emojiTapped), for: .touchUpInside)
        emoji.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(emoji)
        return row
    }

    private func makeVariationChart() -> UIScrollView {
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.showsVerticalScrollIndicator = true
        scroll.showsHorizontalScrollIndicator = false
        scroll.heightAnchor.constraint(equalToConstant: 140).isActive = true
        scroll.backgroundColor = .clear

        let grid = UIStackView()
        grid.axis = .vertical
        grid.spacing = 2
        grid.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(grid)
        NSLayoutConstraint.activate([
            grid.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
            grid.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
            grid.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor),
            grid.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor),
            grid.widthAnchor.constraint(greaterThanOrEqualTo: scroll.frameLayoutGuide.widthAnchor),
        ])

        let sets: [[String]] = vowelBases.map { base in
            let key = chartCaps ? base.uppercased() : base
            return variations[key] ?? variations[base] ?? [base]
        }
        let rowCount = sets.map { $0.count }.max() ?? 0

        for r in 0..<rowCount {
            let row = UIStackView()
            row.axis = .horizontal
            row.spacing = 2
            row.distribution = .fillEqually
            for c in 0..<sets.count {
                if r < sets[c].count {
                    let value = sets[c][r] // already cased — never re-transformed on insert
                    let b = makeKeyButton(title: value, action: r != 0, accent: r == 0)
                    b.titleLabel?.font = UIFont.systemFont(ofSize: 15, weight: r == 0 ? .bold : .regular)
                    b.heightAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
                    b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
                    b.addAction(UIAction { [weak self] _ in self?.insertExact(value) }, for: .touchUpInside)
                    row.addArrangedSubview(b)
                } else {
                    row.addArrangedSubview(flexibleSpacer(minWidth: minimumTouch))
                }
            }
            grid.addArrangedSubview(row)
        }
        return scroll
    }

    private func makeEmojiGrid() -> UIScrollView {
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.showsVerticalScrollIndicator = true
        scroll.showsHorizontalScrollIndicator = false
        scroll.heightAnchor.constraint(equalToConstant: 190).isActive = true
        scroll.backgroundColor = .clear

        let grid = UIStackView()
        grid.axis = .vertical
        grid.spacing = 2
        grid.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(grid)
        NSLayoutConstraint.activate([
            grid.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
            grid.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
            grid.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor),
            grid.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor),
            grid.widthAnchor.constraint(greaterThanOrEqualTo: scroll.frameLayoutGuide.widthAnchor),
        ])

        let emojis: [String] = emojiCategory == 0 ? recentEmojis : emojiCategories[emojiCategory]
        if emojis.isEmpty {
            let hint = UILabel()
            hint.text = "Recently used emoji appear here"
            hint.textColor = colSubtle
            hint.font = UIFont.systemFont(ofSize: 13)
            hint.textAlignment = .center
            hint.heightAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            grid.addArrangedSubview(hint)
            return scroll
        }

        let columns = 8
        var index = 0
        while index < emojis.count {
            let row = UIStackView()
            row.axis = .horizontal
            row.spacing = 2
            row.distribution = .fillEqually
            for _ in 0..<columns {
                if index < emojis.count {
                    let value = emojis[index]
                    let b = makeKeyButton(title: value, action: false)
                    b.titleLabel?.font = UIFont.systemFont(ofSize: 24)
                    b.heightAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
                    b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
                    b.addAction(UIAction { [weak self] _ in self?.insertEmoji(value) }, for: .touchUpInside)
                    if skinToneBases.contains(value) { attachEmojiVariation(to: b, emoji: value) }
                    row.addArrangedSubview(b)
                    index += 1
                } else {
                    row.addArrangedSubview(flexibleSpacer(minWidth: minimumTouch))
                }
            }
            grid.addArrangedSubview(row)
        }
        return scroll
    }

    private func makeEmojiBottomRow() -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 4
        row.distribution = .fill

        let abc = makeKeyButton(title: "ABC", action: true)
        abc.addTarget(self, action: #selector(abcTapped), for: .touchUpInside)
        abc.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(abc)

        let numbers = makeKeyButton(title: "?123", action: true)
        numbers.addTarget(self, action: #selector(symbolsTapped), for: .touchUpInside)
        numbers.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(numbers)

        let space = makeKeyButton(title: "space", action: true)
        space.addTarget(self, action: #selector(spaceTapped), for: .touchUpInside)
        space.widthAnchor.constraint(greaterThanOrEqualToConstant: 72).isActive = true
        row.addArrangedSubview(space)

        let back = makeKeyButton(title: "⌫", action: true)
        back.addTarget(self, action: #selector(backspaceTapped), for: .touchUpInside)
        back.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        row.addArrangedSubview(back)

        let ret = makeKeyButton(title: returnKeyTitle, action: true)
        ret.addTarget(self, action: #selector(returnTapped), for: .touchUpInside)
        ret.widthAnchor.constraint(greaterThanOrEqualToConstant: 64).isActive = true
        row.addArrangedSubview(ret)
        return row
    }

    private func makeKeyButton(title: String, action: Bool, accent: Bool = false) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.titleLabel?.font = UIFont.systemFont(ofSize: 18, weight: .semibold)
        b.layer.cornerRadius = 8
        b.layer.borderWidth = 1
        b.backgroundColor = accent ? colKeyAction : (action ? colKeyAction : colKey)
        b.setTitleColor(accent ? colAccent : colText, for: .normal)
        b.layer.borderColor = colBorder.cgColor
        b.heightAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        b.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
        b.isEnabled = true
        b.clipsToBounds = true
        return b
    }

    private func flexibleSpacer(minWidth: CGFloat = 0) -> UIView {
        let v = UIView()
        if minWidth > 0 { v.widthAnchor.constraint(greaterThanOrEqualToConstant: minWidth).isActive = true }
        v.setContentHuggingPriority(.defaultLow, for: .horizontal)
        v.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return v
    }

    // MARK: - Long-press popups (vowels + emoji skin tones), with slide selection

    private func attachVariation(to button: UIButton, base: String) {
        button.accessibilityIdentifier = "var:\(base)"
        let lp = UILongPressGestureRecognizer(target: self, action: #selector(handleLongPress(_:)))
        lp.minimumPressDuration = 0.35
        lp.cancelsTouchesInView = true
        button.addGestureRecognizer(lp)
    }

    private func attachEmojiVariation(to button: UIButton, emoji: String) {
        button.accessibilityIdentifier = "emoji:\(emoji)"
        let lp = UILongPressGestureRecognizer(target: self, action: #selector(handleEmojiLongPress(_:)))
        lp.minimumPressDuration = 0.35
        lp.cancelsTouchesInView = true
        button.addGestureRecognizer(lp)
    }

    @objc private func handleLongPress(_ gr: UILongPressGestureRecognizer) {
        guard let button = gr.view as? UIButton,
              let id = button.accessibilityIdentifier, id.hasPrefix("var:") else { return }
        let base = String(id.dropFirst(4))
        guard let vars = variations[base], !vars.isEmpty else { return }
        handlePopupGesture(gr, button: button, values: vars, columns: 4) { [weak self] value in
            self?.insertExact(value)
        }
    }

    @objc private func handleEmojiLongPress(_ gr: UILongPressGestureRecognizer) {
        guard let button = gr.view as? UIButton,
              let id = button.accessibilityIdentifier, id.hasPrefix("emoji:") else { return }
        let base = String(id.dropFirst(6))
        guard skinToneBases.contains(base) else { return }
        let values = [base] + skinToneModifiers.map { base + $0 }
        handlePopupGesture(gr, button: button, values: values, columns: 6) { [weak self] value in
            self?.insertEmoji(value)
        }
    }

    private func handlePopupGesture(_ gr: UILongPressGestureRecognizer,
                                    button: UIButton,
                                    values: [String],
                                    columns: Int,
                                    completion: @escaping (String) -> Void) {
        switch gr.state {
        case .began:
            showVariationPopup(for: button, values: values, columns: columns)
        case .changed:
            updateVariationSelection(at: gr.location(in: view))
        case .ended:
            updateVariationSelection(at: gr.location(in: view))
            let chosen = variationSelectedIndex >= 0 && variationSelectedIndex < variationValues.count
                ? variationValues[variationSelectedIndex] : (variationValues.first ?? values.first)
            dismissVariationPopup()
            if let c = chosen { completion(c) }
        case .cancelled, .failed:
            dismissVariationPopup()
        default:
            break
        }
    }

    private func showVariationPopup(for button: UIButton,
                                    values: [String],
                                    columns maxColumns: Int) {
        dismissVariationPopup()
        variationValues = values
        variationSelectedIndex = 0

        let container = UIView()
        container.backgroundColor = colSurface
        container.layer.cornerRadius = 10
        container.layer.borderWidth = 1
        container.layer.borderColor = colBorder.cgColor
        container.layer.shadowColor = UIColor.black.cgColor
        container.layer.shadowOpacity = 0.2
        container.layer.shadowRadius = 6
        container.layer.shadowOffset = CGSize(width: 0, height: 2)

        let columns = min(maxColumns, values.count)
        let rows = max(1, (values.count + columns - 1) / columns)
        let grid = UIStackView()
        grid.axis = .vertical
        grid.spacing = 4

        variationButtons = []
        for r in 0..<rows {
            let row = UIStackView()
            row.axis = .horizontal
            row.spacing = 4
            row.distribution = .fillEqually
            for c in 0..<columns {
                let index = r * columns + c
                if index < values.count {
                    let b = UIButton(type: .system)
                    b.setTitle(values[index], for: .normal)
                    b.titleLabel?.font = UIFont.systemFont(ofSize: 20, weight: .semibold)
                    b.layer.cornerRadius = 6
                    b.backgroundColor = index == 0 ? colKeyAction : colKey
                    b.setTitleColor(index == 0 ? colAccent : colText, for: .normal)
                    b.widthAnchor.constraint(equalToConstant: minimumTouch).isActive = true
                    b.heightAnchor.constraint(equalToConstant: minimumTouch).isActive = true
                    b.isUserInteractionEnabled = false
                    row.addArrangedSubview(b)
                    variationButtons.append(b)
                } else {
                    let spacer = UIView()
                    spacer.widthAnchor.constraint(equalToConstant: minimumTouch).isActive = true
                    row.addArrangedSubview(spacer)
                }
            }
            grid.addArrangedSubview(row)
        }

        grid.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(grid)
        let pad: CGFloat = 6
        NSLayoutConstraint.activate([
            grid.leadingAnchor.constraint(equalTo: container.leadingAnchor, constant: pad),
            grid.trailingAnchor.constraint(equalTo: container.trailingAnchor, constant: -pad),
            grid.topAnchor.constraint(equalTo: container.topAnchor, constant: pad),
            grid.bottomAnchor.constraint(equalTo: container.bottomAnchor, constant: -pad),
        ])

        let cell = minimumTouch
        let gap: CGFloat = 4
        let popupWidth = CGFloat(columns) * cell + CGFloat(max(0, columns - 1)) * gap + 2 * pad
        let popupHeight = CGFloat(rows) * cell + CGFloat(max(0, rows - 1)) * gap + 2 * pad

        container.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(container)
        let buttonFrame = button.convert(button.bounds, to: view)
        let maxX = max(4, view.bounds.width - popupWidth - 4)
        let x = min(max(4, buttonFrame.midX - popupWidth / 2), maxX)
        let y = max(2, buttonFrame.minY - popupHeight - 6)
        NSLayoutConstraint.activate([
            container.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: x),
            container.topAnchor.constraint(equalTo: view.topAnchor, constant: y),
            container.widthAnchor.constraint(equalToConstant: popupWidth),
            container.heightAnchor.constraint(equalToConstant: popupHeight),
        ])
        variationPopup = container
        UISelectionFeedbackGenerator().selectionChanged()
    }

    private func updateVariationSelection(at pointInView: CGPoint) {
        guard variationPopup != nil, !variationButtons.isEmpty else { return }
        var best = -1
        var bestDistance = CGFloat.greatestFiniteMagnitude
        for (i, b) in variationButtons.enumerated() {
            let f = b.convert(b.bounds, to: view)
            let dx = pointInView.x - f.midX
            let dy = pointInView.y - f.midY
            let distance = sqrt(dx * dx + dy * dy)
            if distance < bestDistance { bestDistance = distance; best = i }
        }
        guard best >= 0, best != variationSelectedIndex else { return }
        variationSelectedIndex = best
        for (i, b) in variationButtons.enumerated() {
            b.backgroundColor = (i == best) ? colKeyAction : colKey
            b.setTitleColor((i == best) ? colAccent : colText, for: .normal)
        }
        UISelectionFeedbackGenerator().selectionChanged()
    }

    private func dismissVariationPopup() {
        variationPopup?.removeFromSuperview()
        variationPopup = nil
        variationButtons = []
        variationValues = []
        variationSelectedIndex = -1
    }

    // MARK: - Input actions

    private func applyCase(_ s: String, forceUpper: Bool = false) -> String {
        guard let c = s.first, c.isLetter else { return s }
        return (caps || shift || forceUpper) ? s.uppercased() : s.lowercased()
    }

    @objc private func keyTapped(_ sender: UIButton) {
        guard let raw = sender.title(for: .normal) else { return }
        let uppercase = composing.isEmpty && shouldAutoCapitalize()
        let out = applyCase(raw, forceUpper: uppercase)
        if shift && !caps { shift = false; rebuildKeys() }
        composing.append(out)
        textDocumentProxy.insertText(out)
        updateSuggestions()
    }

    /// Inserts a committed literal (punctuation, currency, number, variation, emoji).
    /// Any composing buffer is flushed and text is inserted directly via insertText —
    /// no marked/underlined composing string is ever left in the document.
    @objc private func exactKeyTapped(_ sender: UIButton) {
        guard let raw = sender.title(for: .normal) else { return }
        insertExact(raw)
    }

    private func insertExact(_ text: String) {
        if shift && !caps { shift = false; rebuildKeys() }
        composing = ""
        textDocumentProxy.insertText(text)
        updateSuggestions()
    }

    private func insertEmoji(_ emoji: String) {
        insertExact(emoji)
        addRecent(emoji)
        if emojiCategory == 0 {
            DispatchQueue.main.async { [weak self] in self?.rebuildKeys() }
        }
    }

    private func addRecent(_ emoji: String) {
        var list = recentEmojis.filter { $0 != emoji }
        list.insert(emoji, at: 0)
        if list.count > recentsMax { list = Array(list.prefix(recentsMax)) }
        recentEmojis = list
        UserDefaults.standard.set(list, forKey: recentsDefaultsKey)
    }

    @objc private func shiftTapped() {
        if shift && !caps { caps = true; shift = true }
        else if caps { caps = false; shift = false }
        else { shift = true }
        rebuildKeys()
    }

    @objc private func backspaceTapped() {
        if !composing.isEmpty {
            composing.removeLast()
            textDocumentProxy.deleteBackward()
            updateSuggestions()
            return
        }
        textDocumentProxy.deleteBackward()
        updateSuggestions()
    }

    @objc private func spaceTapped() { commitComposing(suffix: " ") }
    @objc private func returnTapped() {
        commitComposing(suffix: "\n")
        // The host app may move to a fresh field on Return; re-read its traits.
        refreshInputTraits()
    }

    private func commitComposing(suffix: String) {
        composing = ""
        textDocumentProxy.insertText(suffix)
        updateSuggestions()
    }

    // MARK: - Suggestions (generation guard + debounce)

    private func loadSuggestionsAsync() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let self = self else { return }
            var loaded: [Entry] = []
            if let url = Bundle.main.url(forResource: "suggestions", withExtension: "json"),
               let data = try? Data(contentsOf: url),
               let file = try? JSONDecoder().decode(SuggestionsFile.self, from: data) {
                loaded = file.entries
            }
            DispatchQueue.main.async {
                self.entries = loaded
                self.entriesReady = true
                self.suggestionsLabel.text = "Suggestions"
                self.updateSuggestions()
            }
        }
    }

    private func updateSuggestions() {
        let q = composing.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        suggestionWorkItem?.cancel()
        suggestionWorkItem = nil
        if q.isEmpty || !entriesReady {
            renderCandidates([], query: q)
            meaningLabel.text = ""
            return
        }
        searchGeneration += 1
        let gen = searchGeneration
        let snapshot = entries
        let work = DispatchWorkItem { [weak self] in
            guard let self = self, gen == self.searchGeneration else { return }
            DispatchQueue.global(qos: .userInitiated).async {
                let results = self.search(snapshot, q: q, max: 20)
                DispatchQueue.main.async {
                    guard gen == self.searchGeneration else { return }
                    self.renderCandidates(results, query: q)
                    if let top = results.first, !self.suppressSuggestionMeanings {
                        self.meaningLabel.text = "\(top.entry.d)  →  \(top.entry.e)"
                    } else {
                        self.meaningLabel.text = ""
                    }
                }
            }
        }
        suggestionWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + suggestionDebounceSeconds, execute: work)
    }

    private func search(_ list: [Entry], q: String, max: Int) -> [MatchItem] {
        var out: [MatchItem] = []
        out.reserveCapacity(max * 2)
        for e in list {
            let dl = e.d.lowercased()
            let el = e.e.lowercased()
            let t = e.t ?? "w"
            var matchedDangme = false
            var matchedEng = false
            var score = 1000
            if dl.hasPrefix(q) { matchedDangme = true; score = typeScore(t) + min(dl.count, 60) }
            else if el.hasPrefix(q) { matchedEng = true; score = 1 + typeScore(t) + min(el.count, 60) }
            else if dl.contains(q) { matchedDangme = true; score = 200 + (dl.range(of: q)?.lowerBound.utf16Offset(in: dl) ?? 0) + (t == "s" ? 20 : 0) }
            else if el.contains(q) { matchedEng = true; score = 201 + (el.range(of: q)?.lowerBound.utf16Offset(in: el) ?? 0) + (t == "s" ? 20 : 0) }
            if matchedDangme || matchedEng {
                out.append(MatchItem(entry: e, mainIsDangme: matchedDangme || !matchedEng, score: score))
            }
        }
        out.sort { a, b in a.score == b.score ? a.entry.d.count < b.entry.d.count : a.score < b.score }
        var seen = Set<String>()
        var uniq: [MatchItem] = []
        for m in out {
            let k = m.entry.d.lowercased() + "\u{1}" + m.entry.e.lowercased()
            if seen.contains(k) { continue }
            seen.insert(k)
            uniq.append(m)
            if uniq.count >= max { break }
        }
        return uniq
    }

    private func typeScore(_ t: String) -> Int { if t == "w" { return 0 }; if t == "p" { return 10 }; return 20 }

    private func renderCandidates(_ matches: [MatchItem], query: String) {
        candidatesStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        if matches.isEmpty {
            let lbl = UILabel()
            lbl.text = (query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                ? "Type to see suggestions with meanings"
                : "No matches — keep typing"
            lbl.textColor = colSubtle
            lbl.font = UIFont.systemFont(ofSize: 13)
            candidatesStack.addArrangedSubview(lbl)
            return
        }
        for m in matches {
            let mainText = m.mainIsDangme ? m.entry.d : m.entry.e
            let meaningText = m.mainIsDangme ? m.entry.e : m.entry.d
            let btn = UIButton(type: .system)
            btn.backgroundColor = colKey
            btn.layer.cornerRadius = 8
            btn.layer.borderWidth = 1
            btn.layer.borderColor = colBorder.cgColor
            btn.contentEdgeInsets = UIEdgeInsets(top: 4, left: 10, bottom: 4, right: 10)
            btn.heightAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            btn.widthAnchor.constraint(greaterThanOrEqualToConstant: minimumTouch).isActive = true
            let title = NSMutableAttributedString(
                string: mainText + "\n",
                attributes: [.font: UIFont.systemFont(ofSize: 15, weight: .semibold), .foregroundColor: colText]
            )
            if suppressSuggestionMeanings {
                // Sensitive/secure-looking context: omit the faint meaning line entirely.
                title.replaceCharacters(in: NSRange(location: mainText.utf16.count, length: 1), with: "")
            } else {
                title.append(NSAttributedString(
                    string: meaningText,
                    attributes: [.font: UIFont.systemFont(ofSize: 12), .foregroundColor: colMeaning]
                ))
            }
            btn.setAttributedTitle(title, for: .normal)
            btn.titleLabel?.numberOfLines = suppressSuggestionMeanings ? 1 : 2
            btn.titleLabel?.textAlignment = .center
            btn.accessibilityLabel = suppressSuggestionMeanings ? mainText : "\(mainText), \(meaningText)"
            btn.addAction(UIAction { [weak self] _ in
                self?.commitSuggestion(entry: m.entry, mainIsDangme: m.mainIsDangme)
            }, for: .touchUpInside)
            candidatesStack.addArrangedSubview(btn)
        }
    }

    private func commitSuggestion(entry: Entry, mainIsDangme: Bool) {
        let insert = mainIsDangme ? entry.d : entry.e
        for _ in 0..<composing.count { textDocumentProxy.deleteBackward() }
        composing = ""
        textDocumentProxy.insertText(insert + " ")
        if !suppressSuggestionMeanings { meaningLabel.text = "\(entry.d)  →  \(entry.e)" }
        updateSuggestions()
    }
}
