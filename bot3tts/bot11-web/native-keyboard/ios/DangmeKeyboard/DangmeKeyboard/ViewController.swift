import UIKit

class ViewController: UIViewController {

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.systemBackground
        title = "Dã́ngme Keyboard"

        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])

        let stack = UIStackView()
        stack.axis = .vertical
        stack.spacing = 16
        stack.alignment = .fill
        stack.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -24),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 24),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -48),
        ])

        let icon = UIImageView(image: UIImage(named: "AppIcon") ?? appIconFallback())
        icon.contentMode = .scaleAspectFit
        icon.translatesAutoresizingMaskIntoConstraints = false
        icon.heightAnchor.constraint(equalToConstant: 96).isActive = true
        icon.widthAnchor.constraint(equalToConstant: 96).isActive = true
        let iconWrap = UIStackView(arrangedSubviews: [icon])
        iconWrap.alignment = .center
        stack.addArrangedSubview(iconWrap)

        let heading = UILabel()
        heading.text = "Dã́ngme Keyboard"
        heading.font = UIFont.systemFont(ofSize: 28, weight: .bold)
        heading.textAlignment = .center
        stack.addArrangedSubview(heading)

        let sub = UILabel()
        sub.text = "Dangme ⇄ English keyboard with suggestions, faint meanings, and vowel intonation variations."
        sub.font = UIFont.systemFont(ofSize: 16)
        sub.textColor = .secondaryLabel
        sub.textAlignment = .center
        sub.numberOfLines = 0
        stack.addArrangedSubview(sub)

        let steps = UILabel()
        steps.numberOfLines = 0
        steps.font = UIFont.systemFont(ofSize: 16)
        steps.text = [
            "How to enable:",
            "",
            "1. Open Settings → General → Keyboard → Keyboards → Add New Keyboard…",
            "2. Select “Dã́ngme Keyboard”.",
            "3. Open any app, tap a text field, and tap the globe 🌐 key to switch to Dã́ngme Keyboard.",
            "",
            "Using the keyboard:",
            "• Type to see Dangme ⇄ English suggestions that narrow as you type, with faint meanings.",
            "• ɛ, ɔ, and ŋ are on the main keyboard.",
            "• Long-press any vowel (a, e, ɛ, i, o, ɔ, u) and slide to choose its tone/intonation variation. In Shift/Caps, variations are capitalized.",
            "• The keyboard supports light and dark appearance."
        ].joined(separator: "\n")
        stack.addArrangedSubview(steps)

        let button = UIButton(type: .system)
        button.setTitle("Open Keyboard Settings", for: .normal)
        button.titleLabel?.font = UIFont.systemFont(ofSize: 17, weight: .semibold)
        button.addTarget(self, action: #selector(openSettings), for: .touchUpInside)
        stack.addArrangedSubview(button)
    }

    @objc private func openSettings() {
        if let url = URL(string: UIApplication.openSettingsURLString) {
            UIApplication.shared.open(url)
        }
    }

    private func appIconFallback() -> UIImage? {
        let size = CGSize(width: 96, height: 96)
        UIGraphicsBeginImageContextWithOptions(size, false, 0)
        UIColor.systemOrange.setFill()
        UIBezierPath(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: 20).fill()
        let attrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 42, weight: .bold), .foregroundColor: UIColor.white]
        let str = "D" as NSString
        let s = str.size(withAttributes: attrs)
        str.draw(at: CGPoint(x: (size.width-s.width)/2, y: (size.height-s.height)/2), withAttributes: attrs)
        let img = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        return img
    }
}
