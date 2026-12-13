/** Shared, opt-in text motion originally used on the member wordmark.
 * Include gradientTextCss and add .order-gradient-text to a text-only element.
 * Assign data-motion-paused="true" to the element or a parent to pause.
 * Reduced motion and forced colors keep the normal foreground.
 */
export const gradientTextCss=String.raw`
@media(prefers-reduced-motion:no-preference) and (forced-colors:none){
  @supports (background-clip:text){
    .order-gradient-text:not([data-motion-reduced=true]){
      background-image:
        radial-gradient(ellipse at 36% 48%,#1769ec 1%,transparent 29%),
        radial-gradient(ellipse at 65% 38%,#7044e3 2%,transparent 33%),
        radial-gradient(ellipse at 44% 66%,#029ca6 2%,transparent 26%),
        radial-gradient(ellipse at 65% 54%,#da4074 1%,transparent 31%),
        radial-gradient(ellipse at 54% 52%,#ec7330 1%,transparent 32%),
        radial-gradient(ellipse at 37% 52%,#245ddd 1%,transparent 34%),
        radial-gradient(ellipse at 44% 35%,#8949cc 1%,transparent 30%),
        linear-gradient(110deg,#315de6,#7446da);
      background-size:180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,100% 100%;
      background-clip:text;color:transparent;
      animation:order-letter-orbit 4s linear infinite,order-letter-hue 5s ease-in-out infinite
    }
    [data-motion-paused=true] .order-gradient-text,.order-gradient-text[data-motion-paused=true]{animation-play-state:paused}
  }
}
@keyframes order-letter-orbit{
  0%,100%{background-position:0 0,100% 50%,0 50%,100% 100%,0 100%,50% 0,50% 100%,0 0}
  25%{background-position:100% 0,0 50%,100% 50%,0 100%,0 0,50% 100%,50% 0,0 0}
  50%{background-position:100% 100%,50% 0,50% 100%,0 0,100% 0,100% 50%,0 50%,0 0}
  75%{background-position:0 100%,100% 50%,0 50%,100% 0,100% 100%,50% 0,50% 100%,0 0}
}
@keyframes order-letter-hue{
  from{filter:hue-rotate(0deg) saturate(1.3)}
  to{filter:hue-rotate(-360deg) saturate(1.3)}
}
`;
