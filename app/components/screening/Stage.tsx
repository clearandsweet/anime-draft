type StageProps = {
  prop: "chair" | "cup" | "books";
  label: string;
};

export default function Stage({ prop, label }: StageProps) {
  return (
    <svg viewBox="0 0 560 426" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>
      <defs>
        <linearGradient id="cs-sky" x2="0.2" y2="1">
          <stop stopColor="#201933" />
          <stop offset=".55" stopColor="#403052" />
          <stop offset="1" stopColor="#896476" />
        </linearGradient>
        <linearGradient id="cs-boards" x1="0" x2=".3" y2="1">
          <stop stopColor="#af5153" />
          <stop offset=".55" stopColor="#e37d58" />
          <stop offset="1" stopColor="#8d3744" />
        </linearGradient>
        <linearGradient id="cs-light" x1=".7" y1="0" x2=".42" y2="1">
          <stop stopColor="#fff3b6" stopOpacity=".52" />
          <stop offset="1" stopColor="#ffe9b1" stopOpacity=".13" />
        </linearGradient>
        <pattern
          id="cs-dot"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(23)"
        >
          <circle cx="1" cy="1" r=".72" fill="#27172c" opacity=".66" />
        </pattern>
        <pattern id="cs-seats" width="76" height="66" patternUnits="userSpaceOnUse">
          <path d="M2 68 4 19Q6 4 38 3T72 19L74 68" fill="#24152e" stroke="#32152c" strokeWidth="4" />
          <path d="M4 30 5 19Q7 6 38 6T71 19L72 39Q57 25 36 25T4 30" fill="#70293e" />
          <path d="M10 23Q12 10 38 10T68 23Q50 18 40 18T10 23" fill="#9d3e43" />
          <path d="M12 15Q26 4 55 11" fill="none" stroke="#e47a56" strokeWidth="1.5" />
        </pattern>
        <path id="cs-star" d="M0-12Q1-1 8 0Q1 1 0 12Q-1 1-8 0Q-1-1 0-12Z" fill="#ffdfa1" />
        <g id="cs-veil">
          <path
            d="M-5-4H217Q212 74 151 130Q119 164 54 182C79 206 111 268 136 335L-5 359Z"
            fill="#301932"
          />
          <path
            d="M-5-4H192Q188 45 148 96Q111 141 38 174L46 190Q85 220 115 314L99 324Q72 277 48 257Q80 300 87 338L48 351Q22 326-5 338Z"
            fill="#8e253e"
          />
          <path
            d="M6-2H173C156 73 105 126 35 165L30 182Q75 213 99 294Q75 254 40 222C60 264 69 310 68 333L42 338Q27 279 2 273Z"
            fill="#c6403d"
          />
          <path
            d="M112-4H163Q141 62 97 101T33 159Q87 90 112-4M34 183Q70 232 91 271L47 219Q37 208 34 183M16 204Q50 249 59 329L30 321Z"
            fill="#ef6539"
          />
          <path
            d="M79-2H115C101 50 70 114 28 158L18 167C55 115 75 53 79-2M14-3H39C47 52 33 109 8 145Z"
            fill="#711d39"
          />
          <path
            d="M44-5H77Q70 100 20 154Q43 88 44-5M8 186Q43 235 43 291Q31 257 13 239Z"
            fill="#ed613a"
          />
          <path d="M-2-4H29Q44 132 3 169L19 192Q27 239 20 340H-2Z" fill="#511e37" />
          <path
            d="M18 169C65 156 166 111 194-8M25 194Q97 253 102 304"
            fill="none"
            stroke="#f79d5d"
            strokeWidth="2.6"
          />
          <path
            d="M0 162Q26 172 58 162L62 175Q33 185 0 176Z"
            fill="#f5b96f"
            stroke="#571f3e"
            strokeWidth="2"
          />
          <path d="M1 166Q21 177 59 166" stroke="#fff2ad" strokeWidth="2.8" fill="none" />
          <path d="M42 175Q68 194 60 214" stroke="#efa45e" fill="none" strokeWidth="4" />
          <circle cx="60" cy="212" r="6" fill="#ffcc79" />
          <path d="M54 219H66L70 244Q60 247 50 244Z" fill="#f7ac58" stroke="#60223b" strokeWidth="1.6" />
          <path d="M58 219 55 243M62 219 64 244" stroke="#ffe1a2" strokeWidth="1.4" />
          <path d="M-3 22Q24 71 21 160L86 300Z" fill="url(#cs-dot)" opacity=".42" />
        </g>
        {prop === "chair" && (
          <g id="cs-chair">
            <path
              d="M226 310 230 235 237 235 232 309ZM290 306 278 231H286L298 304ZM262 323 257 247H266L270 321ZM208 314 222 249H230L214 315Z"
              fill="#401b37"
            />
            <path
              d="M228 307 233 239M266 316 262 259M293 300 282 241M212 310 224 254"
              stroke="#c95137"
              strokeWidth="2.5"
            />
            <path
              d="M220 176Q219 148 250 143Q275 139 282 156L289 235 282 242 273 169C270 152 227 155 230 173L238 239 232 245Z"
              fill="#63203b"
              stroke="#381935"
              strokeWidth="2.4"
            />
            <path
              d="M226 175Q225 157 251 152Q274 149 279 163L284 201 232 210Z"
              fill="#de4434"
              stroke="#48203a"
              strokeWidth="3"
            />
            <path d="M230 174Q229 160 251 157Q272 153 275 164L280 192 263 171 235 200Z" fill="#f15f36" />
            <path
              d="M225 168Q226 149 253 146Q275 144 280 158M235 171Q243 159 258 160"
              stroke="#ffbc6d"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M233 234 284 226 298 242 265 258 209 255 207 247Z"
              fill="#501b36"
              stroke="#38152f"
              strokeWidth="2.2"
            />
            <path
              d="M206 243Q205 239 233 229L281 225Q292 225 295 234L296 240 259 251 210 251Z"
              fill="#b12f38"
              stroke="#45213b"
              strokeWidth="2"
            />
            <path d="M208 243 234 230 284 227 294 233 262 245Z" fill="#f56338" />
            <path
              d="M211 244 261 246 293 236M231 162Q245 153 265 155"
              fill="none"
              stroke="#ffbe73"
              strokeWidth="2.3"
            />
            <path d="M247 182 254 173 262 179 255 190Z" fill="#b53a38" />
            <circle cx="254.5" cy="181" r="2.6" fill="#ffc27b" />
          </g>
        )}
        {prop === "cup" && (
          <g id="cs-cup">
            <path
              d="M205 161H173Q173 231 243 221M291 161H326Q323 231 263 221"
              fill="none"
              stroke="#552032"
              strokeWidth="18"
            />
            <path
              d="M205 161H173Q173 231 243 221M291 161H326Q323 231 263 221"
              fill="none"
              stroke="#efa64f"
              strokeWidth="10"
            />
            <path
              d="M246 232H259L267 282 289 289 290 298H211L212 289 237 282Z"
              fill="#f4a54d"
              stroke="#4c1f34"
              strokeWidth="3"
            />
            <path
              d="M197 143H305Q304 234 251 250Q203 240 197 143Z"
              fill="#f6b454"
              stroke="#4c1f34"
              strokeWidth="4"
            />
            <path d="M207 155H224Q221 200 241 232Q211 210 207 155" fill="#fff1ae" />
            <path d="M282 155H301Q297 228 252 246Q283 207 282 155" fill="#b64d3f" />
            <rect
              x="192"
              y="138"
              width="118"
              height="15"
              rx="6"
              stroke="#4c1f34"
              strokeWidth="4"
              fill="#ffda8a"
            />
            <path
              d="M251 163 259 181 278 184 264 198 267 217 251 207 235 217 238 198 224 184 243 181Z"
              fill="#ca4435"
            />
            <path d="M210 292H291L301 315H200Z" fill="#40213b" stroke="#4c1f34" strokeWidth="3" />
            <rect x="225" y="297" width="49" height="12" rx="2" fill="#e99851" />
            <use href="#cs-star" transform="translate(301 139) scale(1.7)" />
          </g>
        )}
        {prop === "books" && (
          <g id="cs-books">
            <path d="M161 301 243 301 274 294 339 294 351 306 313 320 157 320Z" fill="#502036" />
            <path d="M174 304V183L210 178V304Z" fill="#c83f38" stroke="#492036" strokeWidth="3" />
            <path d="M210 305V151L240 146 244 306Z" fill="#f8b251" stroke="#492036" strokeWidth="3" />
            <path
              d="M246 303 248 192 277 192 274 304Z"
              fill="#246760"
              stroke="#492036"
              strokeWidth="3"
            />
            <path
              d="M277 198 301 187 338 297 310 307Z"
              fill="#df6653"
              stroke="#492036"
              strokeWidth="3"
            />
            <path
              d="M180 196 204 193M180 203 204 200M180 286H204M255 205H269M254 287H268M290 213 302 208M310 275 324 270"
              stroke="#f1cc88"
              strokeWidth="3"
            />
            <rect x="218" y="160" width="15" height="46" fill="#552139" />
            <use href="#cs-star" transform="translate(191 247) scale(1.35)" />
            <use href="#cs-star" transform="translate(262 239) scale(.87)" />
            <path
              d="M275 172 268 148 288 160 308 146 309 172 331 182 308 190 305 211 287 195 264 201 274 181 254 168Z"
              fill="#ffdc88"
              stroke="#502036"
              strokeWidth="3"
            />
          </g>
        )}
      </defs>
      <path d="M0 0H560V426H0Z" fill="url(#cs-sky)" />
      <circle cx="292" cy="189" r="149" fill="none" stroke="#c58875" strokeWidth="1" opacity=".66" />
      <circle cx="292" cy="189" r="143" fill="none" stroke="#c58875" strokeWidth=".75" opacity=".52" />
      <g fill="#ffdc98">
        <circle cx="173" cy="150" r="2" />
        <circle cx="201" cy="98" r="2.3" />
        <circle cx="336" cy="38" r="1.9" />
        <circle cx="363" cy="138" r="2.3" />
        <circle cx="255" cy="99" r="1.8" />
        <circle cx="397" cy="125" r="1.8" />
        <circle cx="276" cy="54" r="1.4" />
        <circle cx="334" cy="165" r="1.6" />
        <circle cx="321" cy="206" r="1.9" />
        <circle cx="186" cy="239" r="1.7" />
        <circle cx="384" cy="226" r="1.6" />
        <circle cx="465" cy="216" r="2" />
        <circle cx="175" cy="202" r="2.2" />
        <circle cx="245" cy="42" r="1.4" />
      </g>
      <g>
        <use href="#cs-star" transform="translate(203 142) scale(.9)" />
        <use href="#cs-star" transform="translate(215 58) scale(1.32)" />
        <use href="#cs-star" transform="translate(276 89) scale(.69)" />
        <use href="#cs-star" transform="translate(119 192) scale(1.24)" />
        <use href="#cs-star" transform="translate(317 128) scale(.78)" />
        <use href="#cs-star" transform="translate(364 174) scale(1.56)" />
        <use href="#cs-star" transform="translate(425 193) scale(.72)" />
        <use href="#cs-star" transform="translate(462 143) scale(.82)" />
        <use href="#cs-star" transform="translate(141 238) scale(.61)" />
        <use href="#cs-star" transform="translate(323 47) scale(.43)" />
      </g>
      <path
        d="M373 58A47 47 0 1 0 423 118A45 45 0 0 1 373 58"
        transform="translate(-4 -4) rotate(-13 382 95)"
        fill="#fcd392"
      />
      <path d="M390 54 113 304Q253 343 389 301L428 42Z" fill="url(#cs-light)" />
      <path d="M408 37 382 286M396 60 173 278" stroke="#ffe5b9" opacity=".3" />
      <path d="M0 238Q137 295 279 271Q423 245 560 245V426H0Z" fill="#3b2036" />
      <path d="M0 272Q280 248 560 272V406H0Z" fill="url(#cs-boards)" />
      <path d="M0 272Q280 248 560 272V406H0Z" fill="url(#cs-dot)" opacity=".3" />
      <ellipse cx="256" cy="306" rx="151" ry="37" fill="#ffc77c" />
      <ellipse cx="256" cy="306" rx="144" ry="33" fill="#ffdc93" />
      <g stroke="#803448" fill="none" opacity=".48" strokeWidth="1.2">
        <path d="M0 286H560M0 308H560M0 334H560M0 365H560M0 404H560" />
        <path d="M56 286 44 308M360 286 363 308M165 308 157 334M465 308 489 334M314 334 315 365M203 261 198 286M425 261 441 286" />
      </g>
      <path d="M164 316 213 298 271 301 311 313 168 349 84 348Z" fill="#8b3850" opacity=".69" />
      <path d="M40 0H482Q422 47 338 20 245 65 160 18L127 45Z" fill="#281a31" />
      <use href="#cs-veil" />
      <use href="#cs-veil" transform="translate(560 0) scale(-.80 1)" />
      <path d="M0 0H560V26Q488 53 434 16Q349 53 281 19Q192 53 116 17Q65 48 0 36Z" fill="#721d38" />
      <path d="M0 0H560V8Q487 42 434 7Q351 39 281 10Q194 39 116 8Q65 34 0 25Z" fill="#c8433a" />
      <path
        d="M0 34Q65 45 116 15Q191 50 281 17Q349 49 434 14Q488 49 560 24"
        fill="none"
        stroke="#f3a552"
        strokeWidth="2.5"
      />
      <use href={`#cs-${prop}`} />
      <g fill="#fbd284">
        <path d="M0 340Q280 370 560 340V358Q280 388 0 358Z" />
        <path d="M0 343Q280 373 560 343V353Q280 383 0 353Z" fill="#6a283a" />
      </g>
      <path d="M0 351Q280 382 560 351V426H0Z" fill="#28182f" />
      <path
        d="M0 345Q280 376 560 345"
        fill="none"
        stroke="#ffcc7d"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray=".01 18"
      />
      <rect x="-20" y="0" width="640" height="60" fill="url(#cs-seats)" transform="translate(0 359)" />
      <rect x="-40" y="0" width="640" height="65" fill="url(#cs-seats)" transform="translate(38 384)" />
      <path d="M0 0H560V426H0Z" opacity=".14" fill="url(#cs-dot)" />
      <path d="M0 369H560V426H0Z" fill="#21132b" opacity=".38" />
    </svg>
  );
}
