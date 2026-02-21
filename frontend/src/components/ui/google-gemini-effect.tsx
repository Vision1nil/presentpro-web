"use client";

import { cn } from "@/lib/utils";
import { motion, type MotionValue, type Transition } from "framer-motion";
import { WaitlistOpenButton } from "@/components/waitlist/WaitlistOpenButton";

const transition: Transition = {
  duration: 0,
  ease: "linear" as const
};

export function GoogleGeminiEffect({
  pathLengths,
  title,
  description,
  className
}: {
  pathLengths: MotionValue<number>[];
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("sticky top-24 md:top-40 h-[calc(100vh-6rem)] md:h-[calc(100vh-10rem)]", className)}>
      <div className="pp-container pt-2">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-primary text-center">
          Privacy
        </p>
        <p className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-bold pb-4 text-center text-foreground">
          {title}
        </p>
        <p className="text-base md:text-lg font-normal text-center text-muted-foreground mt-4 max-w-xl mx-auto">
          {description}
        </p>
      </div>

      <div className="absolute left-0 w-full h-[890px] -top-20 md:-top-40 flex items-center justify-center bg-transparent pointer-events-none">
        <WaitlistOpenButton
          source="google_gemini_effect"
          className="pointer-events-auto font-bold bg-primary rounded-none md:px-6 md:py-3 px-4 py-2 md:mt-24 mt-8 z-30 md:text-base text-primary-foreground text-sm w-fit mx-auto hover:bg-primary/90 transition-colors shadow-[0_16px_40px_rgba(84,140,49,0.28)]"
        >
          Waitlist
        </WaitlistOpenButton>
      </div>

      <svg
        width="1440"
        height="890"
        viewBox="0 0 1440 890"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute left-0 -top-20 md:-top-40 w-full pointer-events-none"
        aria-hidden
      >
        <motion.path
          d="M0 663C145.5 663 191 666.265 269 647C326.5 630 339.5 621 397.5 566C439 531.5 455 529.5 490 523C509.664 519.348 521 503.736 538 504.236C553.591 504.236 562.429 514.739 584.66 522.749C592.042 525.408 600.2 526.237 607.356 523.019C624.755 515.195 641.446 496.324 657 496.735C673.408 496.735 693.545 519.572 712.903 526.769C718.727 528.934 725.184 528.395 730.902 525.965C751.726 516.727 764.085 497.156 782.623 496.735C794.684 496.47 804.061 503.725 822.14 520.603C830.575 528.456 841.744 530.755 852.373 526.063C871.912 517.466 889.654 497.254 907.5 496.735C930.342 496.735 958.5 518.5 1000.5 535C1043.5 552 1089 542.5 1124 511.5C1159 480.5 1167 474.5 1199.5 466C1214.5 462 1242 455.5 1268 455.5C1340.4 455.5 1380 455.5 1440 455.5"
          stroke="url(#grad1)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[0] }}
          transition={transition}
        />
        <motion.path
          d="M0 663C145.5 663 191 666.265 269 647C326.5 630 339.5 621 397.5 566C439 531.5 455 529.5 490 523C509.664 519.348 521 503.736 538 504.236C553.591 504.236 562.429 514.739 584.66 522.749C592.042 525.408 600.2 526.237 607.356 523.019C624.755 515.195 641.446 496.324 657 496.735C673.408 496.735 693.545 519.572 712.903 526.769C718.727 528.934 725.184 528.395 730.902 525.965C751.726 516.727 764.085 497.156 782.623 496.735C794.684 496.47 804.061 503.725 822.14 520.603C830.575 528.456 841.744 530.755 852.373 526.063C871.912 517.466 889.654 497.254 907.5 496.735C930.342 496.735 958.5 518.5 1000.5 535C1043.5 552 1089 542.5 1124 511.5C1159 480.5 1167 474.5 1199.5 466C1214.5 462 1242 455.5 1268 455.5C1340.4 455.5 1380 455.5 1440 455.5"
          stroke="url(#grad2)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[1] }}
          transition={transition}
        />
        <motion.path
          d="M0 587C147.5 587 277 587 310 573C348.5 556.5 378 536 408.5 509.5C444 478.5 454.5 476 484.5 476C506.5 476 518.5 489 535.5 499.5C554.5 511.5 572.517 516.635 587 516.5C605.5 516.5 622 499.5 645 485.5C668 471.5 695 478.5 720 491.5C745 504.5 761.5 511.5 780 511.5C794.5 511.5 815.811 499.5 835.5 491.5C855.189 483.5 877 479.5 898.5 491.5C935 512 958 526.5 988.5 526.5C1026 526.5 1062.5 502.5 1095.5 478.5C1138.5 450 1174 432.5 1231.5 432.5C1289 432.5 1326 432.5 1440 432.5"
          stroke="url(#grad3)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[2] }}
          transition={transition}
        />
        <motion.path
          d="M0 587C147.5 587 277 587 310 573C348.5 556.5 378 536 408.5 509.5C444 478.5 454.5 476 484.5 476C506.5 476 518.5 489 535.5 499.5C554.5 511.5 572.517 516.635 587 516.5C605.5 516.5 622 499.5 645 485.5C668 471.5 695 478.5 720 491.5C745 504.5 761.5 511.5 780 511.5C794.5 511.5 815.811 499.5 835.5 491.5C855.189 483.5 877 479.5 898.5 491.5C935 512 958 526.5 988.5 526.5C1026 526.5 1062.5 502.5 1095.5 478.5C1138.5 450 1174 432.5 1231.5 432.5C1289 432.5 1326 432.5 1440 432.5"
          stroke="url(#grad4)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[3] }}
          transition={transition}
        />
        <motion.path
          d="M0 514C147.5 514 207 511.5 255 510C303 508.5 340.5 512.5 380 512.5C419.5 512.5 461.5 492 502 476.5C533 464.5 560.5 456 593 456C625.5 456 653.5 476 684.5 485C715.5 494 754 502 789 502C824 502 855.5 484.5 895 469.5C934.5 454.5 974.5 449.5 1020.5 449.5C1066.5 449.5 1105 469.5 1155 484C1205 498.5 1269 502 1312.5 502C1356 502 1384 502 1440 502"
          stroke="url(#grad5)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[4] }}
          transition={transition}
        />

        <defs>
          <filter id="blurMe">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" />
          </filter>
        </defs>

        <motion.path
          filter="url(#blurMe)"
          d="M0 663C145.5 663 191 666.265 269 647C326.5 630 339.5 621 397.5 566C439 531.5 455 529.5 490 523C509.664 519.348 521 503.736 538 504.236C553.591 504.236 562.429 514.739 584.66 522.749C592.042 525.408 600.2 526.237 607.356 523.019C624.755 515.195 641.446 496.324 657 496.735C673.408 496.735 693.545 519.572 712.903 526.769C718.727 528.934 725.184 528.395 730.902 525.965C751.726 516.727 764.085 497.156 782.623 496.735C794.684 496.47 804.061 503.725 822.14 520.603C830.575 528.456 841.744 530.755 852.373 526.063C871.912 517.466 889.654 497.254 907.5 496.735C930.342 496.735 958.5 518.5 1000.5 535C1043.5 552 1089 542.5 1124 511.5C1159 480.5 1167 474.5 1199.5 466C1214.5 462 1242 455.5 1268 455.5C1340.4 455.5 1380 455.5 1440 455.5"
          stroke="url(#grad1)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[0] }}
          transition={transition}
        />
        <motion.path
          filter="url(#blurMe)"
          d="M0 587C147.5 587 277 587 310 573C348.5 556.5 378 536 408.5 509.5C444 478.5 454.5 476 484.5 476C506.5 476 518.5 489 535.5 499.5C554.5 511.5 572.517 516.635 587 516.5C605.5 516.5 622 499.5 645 485.5C668 471.5 695 478.5 720 491.5C745 504.5 761.5 511.5 780 511.5C794.5 511.5 815.811 499.5 835.5 491.5C855.189 483.5 877 479.5 898.5 491.5C935 512 958 526.5 988.5 526.5C1026 526.5 1062.5 502.5 1095.5 478.5C1138.5 450 1174 432.5 1231.5 432.5C1289 432.5 1326 432.5 1440 432.5"
          stroke="url(#grad3)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[2] }}
          transition={transition}
        />
        <motion.path
          filter="url(#blurMe)"
          d="M0 514C147.5 514 207 511.5 255 510C303 508.5 340.5 512.5 380 512.5C419.5 512.5 461.5 492 502 476.5C533 464.5 560.5 456 593 456C625.5 456 653.5 476 684.5 485C715.5 494 754 502 789 502C824 502 855.5 484.5 895 469.5C934.5 454.5 974.5 449.5 1020.5 449.5C1066.5 449.5 1105 469.5 1155 484C1205 498.5 1269 502 1312.5 502C1356 502 1384 502 1440 502"
          stroke="url(#grad5)"
          strokeWidth="2"
          fill="none"
          initial={{ pathLength: 0 }}
          style={{ pathLength: pathLengths[4] }}
          transition={transition}
        />

        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.9" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.55" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="grad3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.75" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="grad4" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.4" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="grad5" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.65" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
