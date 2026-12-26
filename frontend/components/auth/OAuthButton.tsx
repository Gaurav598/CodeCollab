"use client";

import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";

interface OAuthButtonProps extends HTMLMotionProps<"a"> {
  icon: React.ReactNode;
  children: React.ReactNode;
}

export const OAuthButton = React.forwardRef<HTMLAnchorElement, OAuthButtonProps>(
  ({ icon, children, className = "", ...props }, ref) => {
    return (
      <motion.a
        ref={ref}
        whileHover="hover"
        whileTap="tap"
        initial="initial"
        variants={{
          initial: { y: 0, scale: 1 },
          hover: { y: -2, scale: 1.01 },
          tap: { y: 1, scale: 0.98 },
        }}
        className={`
          relative flex w-full items-center justify-center gap-2.5 overflow-hidden 
          rounded-lg border border-border bg-surface px-4 py-2.5 
          text-sm font-medium text-foreground
          transition-colors duration-150
          hover:border-primary/40 hover:bg-muted
          ${className}
        `}
        {...props}
      >
        {/* Glow effect on hover */}
        <motion.div
          variants={{
            initial: { opacity: 0 },
            hover: { opacity: 1 },
            tap: { opacity: 0 },
          }}
          className="pointer-events-none absolute inset-0 -z-10 rounded-xl bg-gradient-to-r from-primary/0 via-primary/5 to-primary/0 opacity-0 transition-opacity duration-300"
        />
        
        {/* Animated Icon Container */}
        <motion.div
          variants={{
            initial: { scale: 1 },
            hover: { scale: 1.1, rotate: 5 },
            tap: { scale: 0.9, rotate: -5 },
          }}
          transition={{ type: "spring", stiffness: 400, damping: 10 }}
          className="flex items-center justify-center"
        >
          {icon}
        </motion.div>
        
        <span>{children}</span>
      </motion.a>
    );
  }
);

OAuthButton.displayName = "OAuthButton";
