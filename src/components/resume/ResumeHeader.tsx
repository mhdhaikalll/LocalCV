import { memo } from "react";
import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconMail,
  IconMapPin,
  IconPhone,
  IconWorld,
  type Icon,
} from "@tabler/icons-react";
import type { Contact, ContactKey } from "@/lib/model";
import { contactItems, type HeaderTokens, type PageMetrics, type TemplateSpec } from "@/lib/render";

const ICONS: Record<ContactKey, Icon> = {
  location: IconMapPin,
  phone: IconPhone,
  email: IconMail,
  website: IconWorld,
  linkedin: IconBrandLinkedin,
  github: IconBrandGithub,
};

const SEPARATORS = { bar: " | ", dot: " · ", comma: ", ", space: "   " } as const;

function Photo({ photo, spec }: { photo: NonNullable<Contact["photo"]>; spec: TemplateSpec }) {
  const { sizePt, shape } = spec.header.photo!;
  return (
    <div
      style={{
        width: `${sizePt}pt`,
        height: `${sizePt}pt`,
        flexShrink: 0,
        overflow: "hidden",
        borderRadius: shape === "circle" ? "50%" : "8pt",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- data-URL photo; must not go through the image optimizer */}
      <img
        src={photo.src}
        alt=""
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
          transform: `translate(${photo.offsetX}%, ${photo.offsetY}%) scale(${photo.zoom})`,
        }}
      />
    </div>
  );
}

export const ResumeHeader = memo(function ResumeHeader({
  contact,
  header,
  page,
  spec,
  picture = false,
}: {
  contact: Contact;
  header: HeaderTokens;
  page: PageMetrics;
  spec: TemplateSpec;
  picture?: boolean;
}) {
  const Name = picture ? "p" : "h1";
  const items = contactItems(contact, header.contact);
  const photo = header.photo && spec.header.photo && contact.photo;
  const beside = photo && spec.header.photo!.place === "beside";
  const headline = header.headline && contact.headline.trim();
  const small = `${(page.fontSize * 0.92).toFixed(2)}pt`;

  return (
    <header
      data-piece="header"
      data-edit="contact"
      style={{
        textAlign: header.align,
        ...(beside ? { display: "flex", alignItems: "center", gap: "16pt" } : {}),
      }}
    >
      {beside ? <Photo photo={photo} spec={spec} /> : null}
      <div style={beside ? { flex: 1, minWidth: 0 } : undefined}>
        {photo && !beside ? (
          <div
            style={{
              display: "flex",
              justifyContent:
                header.align === "center" ? "center" : header.align === "right" ? "flex-end" : "flex-start",
              paddingBottom: "8pt",
            }}
          >
            <Photo photo={photo} spec={spec} />
          </div>
        ) : null}
        <Name
          style={{
            margin: 0,
            fontFamily: page.headingFont,
            fontSize: `${page.nameSize.toFixed(2)}pt`,
            fontWeight: 700,
            lineHeight: 1.1,
            color: page.headingColor,
          }}
        >
          {contact.name.trim() || "Your Name"}
        </Name>
        {headline ? (
          <p style={{ margin: "2pt 0", fontSize: small, color: "#4b5563" }}>{headline}</p>
        ) : null}
        {items.length ? (
          <p style={{ margin: 0, fontSize: small, color: "#374151", overflowWrap: "anywhere" }}>
            {items.map((item, i) => {
              const ItemIcon = ICONS[item.key];
              return (
                <span key={item.key}>
                  {i > 0 ? (
                    <span style={{ whiteSpace: "pre-wrap" }}>{SEPARATORS[header.separator]}</span>
                  ) : null}
                  {header.icons ? (
                    <ItemIcon
                      size={`${(page.fontSize * 0.95).toFixed(2)}pt`}
                      aria-hidden
                      style={{ display: "inline", verticalAlign: "-0.12em", marginRight: "2.5pt" }}
                    />
                  ) : null}
                  {item.href && !picture ? (
                    <a href={item.href} style={{ color: "inherit", textDecoration: "none" }}>
                      {item.text}
                    </a>
                  ) : (
                    item.text
                  )}
                </span>
              );
            })}
          </p>
        ) : null}
      </div>
    </header>
  );
});
