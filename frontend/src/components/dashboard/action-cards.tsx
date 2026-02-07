"use client";

import { RippleLink } from "@/components/ui/ripple-link";
import styles from "../../app/app/dashboard.module.css";

interface ActionCard {
  id: string;
  title: string;
  description: string;
  href: string;
  primary: boolean;
}

interface ActionCardsProps {
  cards: ActionCard[];
}

export function ActionCards({ cards }: ActionCardsProps) {
  return (
    <div className={styles.actionGrid}>
      {cards.map((card) => (
        <RippleLink
          key={card.id}
          href={card.href}
          rippleColor={card.primary ? "rgba(255,255,255,0.4)" : "rgba(116,192,68,0.3)"}
          className={`${styles.actionCard} ${card.primary ? styles.actionCardPrimary : ""}`}
        >
          <div className={styles.actionContent}>
            <h3 className={styles.actionTitle}>{card.title}</h3>
            <p className={styles.actionDesc}>{card.description}</p>
          </div>
        </RippleLink>
      ))}
    </div>
  );
}
