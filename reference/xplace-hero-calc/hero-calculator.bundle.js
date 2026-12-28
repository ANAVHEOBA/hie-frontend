/*! For license information please see index.bundle.js.LICENSE.txt */
import {
    getContext as e,
    getElement as t,
    store as r,
    withSyncEvent as n
} from "@wordpress/interactivity";

function a() {
    var e, t, r = "function" == typeof Symbol ? Symbol : {},
        n = r.iterator || "@@iterator",
        o = r.toStringTag || "@@toStringTag";

    function c(r, n, a, o) {
        var c = n && n.prototype instanceof u ? n : u,
            s = Object.create(c.prototype);
        return i(s, "_invoke", function(r, n, a) {
            var i, o, c, u = 0,
                s = a || [],
                d = !1,
                v = {
                    p: 0,
                    n: 0,
                    v: e,
                    a: f,
                    f: f.bind(e, 4),
                    d: function(t, r) {
                        return i = t, o = 0, c = e, v.n = r, l
                    }
                };

            function f(r, n) {
                for (o = r, c = n, t = 0; !d && u && !a && t < s.length; t++) {
                    var a, i = s[t],
                        f = v.p,
                        h = i[2];
                    r > 3 ? (a = h === n) && (c = i[(o = i[4]) ? 5 : (o = 3, 3)], i[4] = i[5] = e) : i[0] <= f && ((a = r < 2 && f < i[1]) ? (o = 0, v.v = n, v.n = i[1]) : f < h && (a = r < 3 || i[0] > n || n > h) && (i[4] = r, i[5] = n, v.n = h, o = 0))
                }
                if (a || r > 1) return l;
                throw d = !0, n
            }
            return function(a, s, h) {
                if (u > 1) throw TypeError("Generator is already running");
                for (d && 1 === s && f(s, h), o = s, c = h;
                    (t = o < 2 ? e : c) || !d;) {
                    i || (o ? o < 3 ? (o > 1 && (v.n = -1), f(o, c)) : v.n = c : v.v = c);
                    try {
                        if (u = 2, i) {
                            if (o || (a = "next"), t = i[a]) {
                                if (!(t = t.call(i, c))) throw TypeError("iterator result is not an object");
                                if (!t.done) return t;
                                c = t.value, o < 2 && (o = 0)
                            } else 1 === o && (t = i.return) && t.call(i), o < 2 && (c = TypeError("The iterator does not provide a '" + a + "' method"), o = 1);
                            i = e
                        } else if ((t = (d = v.n < 0) ? c : r.call(n, v)) !== l) break
                    } catch (t) {
                        i = e, o = 1, c = t
                    } finally {
                        u = 1
                    }
                }
                return {
                    value: t,
                    done: d
                }
            }
        }(r, a, o), !0), s
    }
    var l = {};

    function u() {}

    function s() {}

    function d() {}
    t = Object.getPrototypeOf;
    var v = [][n] ? t(t([][n]())) : (i(t = {}, n, function() {
            return this
        }), t),
        f = d.prototype = u.prototype = Object.create(v);

    function h(e) {
        return Object.setPrototypeOf ? Object.setPrototypeOf(e, d) : (e.__proto__ = d, i(e, o, "GeneratorFunction")), e.prototype = Object.create(f), e
    }
    return s.prototype = d, i(f, "constructor", d), i(d, "constructor", s), s.displayName = "GeneratorFunction", i(d, o, "GeneratorFunction"), i(f), i(f, o, "Generator"), i(f, n, function() {
        return this
    }), i(f, "toString", function() {
        return "[object Generator]"
    }), (a = function() {
        return {
            w: c,
            m: h
        }
    })()
}

function i(e, t, r, n) {
    var a = Object.defineProperty;
    try {
        a({}, "", {})
    } catch (e) {
        a = 0
    }
    i = function(e, t, r, n) {
        function o(t, r) {
            i(e, t, function(e) {
                return this._invoke(t, r, e)
            })
        }
        t ? a ? a(e, t, {
            value: r,
            enumerable: !n,
            configurable: !n,
            writable: !n
        }) : e[t] = r : (o("next", 0), o("throw", 1), o("return", 2))
    }, i(e, t, r, n)
}

function o(e, t, r, n, a, i, o) {
    try {
        var c = e[i](o),
            l = c.value
    } catch (e) {
        return void r(e)
    }
    c.done ? t(l) : Promise.resolve(l).then(n, a)
}

function c(e) {
    return function() {
        var t = this,
            r = arguments;
        return new Promise(function(n, a) {
            var i = e.apply(t, r);

            function c(e) {
                o(i, n, a, c, l, "next", e)
            }

            function l(e) {
                o(i, n, a, c, l, "throw", e)
            }
            c(void 0)
        })
    }
}

function l(e, t) {
    var r = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"];
    if (!r) {
        if (Array.isArray(e) || (r = d(e)) || t && e && "number" == typeof e.length) {
            r && (e = r);
            var n = 0,
                a = function() {};
            return {
                s: a,
                n: function() {
                    return n >= e.length ? {
                        done: !0
                    } : {
                        done: !1,
                        value: e[n++]
                    }
                },
                e: function(e) {
                    throw e
                },
                f: a
            }
        }
        throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.")
    }
    var i, o = !0,
        c = !1;
    return {
        s: function() {
            r = r.call(e)
        },
        n: function() {
            var e = r.next();
            return o = e.done, e
        },
        e: function(e) {
            c = !0, i = e
        },
        f: function() {
            try {
                o || null == r.return || r.return()
            } finally {
                if (c) throw i
            }
        }
    }
}

function u(e) {
    return function(e) {
        if (Array.isArray(e)) return v(e)
    }(e) || function(e) {
        if ("undefined" != typeof Symbol && null != e[Symbol.iterator] || null != e["@@iterator"]) return Array.from(e)
    }(e) || d(e) || function() {
        throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.")
    }()
}

function s(e, t) {
    return function(e) {
        if (Array.isArray(e)) return e
    }(e) || function(e, t) {
        var r = null == e ? null : "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"];
        if (null != r) {
            var n, a, i, o, c = [],
                l = !0,
                u = !1;
            try {
                if (i = (r = r.call(e)).next, 0 === t) {
                    if (Object(r) !== r) return;
                    l = !1
                } else
                    for (; !(l = (n = i.call(r)).done) && (c.push(n.value), c.length !== t); l = !0);
            } catch (e) {
                u = !0, a = e
            } finally {
                try {
                    if (!l && null != r.return && (o = r.return(), Object(o) !== o)) return
                } finally {
                    if (u) throw a
                }
            }
            return c
        }
    }(e, t) || d(e, t) || function() {
        throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.")
    }()
}

function d(e, t) {
    if (e) {
        if ("string" == typeof e) return v(e, t);
        var r = {}.toString.call(e).slice(8, -1);
        return "Object" === r && e.constructor && (r = e.constructor.name), "Map" === r || "Set" === r ? Array.from(e) : "Arguments" === r || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r) ? v(e, t) : void 0
    }
}

function v(e, t) {
    (null == t || t > e.length) && (t = e.length);
    for (var r = 0, n = Array(t); r < t; r++) n[r] = e[r];
    return n
}
var f = /^[A-Z]{3,4}$/;

function h(e, t) {
    var r = e.trim().replace(",", ".");
    return /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(r) ? (r.split(".")[1] || "").length > t || !/[1-9]/.test(r) ? null : r : null
}

function p(e) {
    var t;
    if (!e || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(String(e.amount))) return null;
    var r = s(String(e.amount).split("."), 2),
        n = r[0],
        a = r[1],
        i = document.documentElement.lang || "en-US",
        o = new Intl.NumberFormat(i, {
            maximumFractionDigits: 0
        }),
        c = (null === (t = new Intl.NumberFormat(i).formatToParts(1.1).find(function(e) {
            return "decimal" === e.type
        })) || void 0 === t ? void 0 : t.value) || ".";
    return o.format(BigInt(n)) + (void 0 === a ? "" : c + a)
}

function m(e, t) {
    if (!e || !f.test(e.currency)) return null;
    var r = p(e);
    if (null === r) return null;
    var n = null == t ? void 0 : t[e.currency];
    return n ? "".concat(n).concat(r) : "".concat(r, " ").concat(e.currency)
}

function y(e) {
    var t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : "",
        r = arguments.length > 2 ? arguments[2] : void 0,
        n = document.createElement(e);
    return n.className = t, void 0 !== r && n.append(r), n
}

function g(e, t, r) {
    var n = y("img", e);
    n.alt = "";
    var a = _(t, r);
    return a && (n.src = a), n
}

function b(e) {
    return "string" == typeof e ? e : ""
}

function _(e, t) {
    try {
        var r = new URL(e);
        return "http:" === r.protocol && r.host === t && (r.protocol = "https:"), "https:" === r.protocol ? r.href : null
    } catch (e) {
        return null
    }
}

function w(e, t, r) {
    var n = m(e, r);
    return n && /^0(?:\.0+)?$/.test(String(e.amount)) ? t.free : n
}

function x(e) {
    return Array.isArray(e) ? e.find(function(e) {
        return e && !0 === e.selected
    }) : null
}

function S(e, t, r) {
    var n = x(null == e ? void 0 : e.send_via),
        a = x(null == e ? void 0 : e.receive_via),
        i = (null == n ? void 0 : n.code) || t.sendRail,
        o = (null == a ? void 0 : a.code) || t.receiveRail,
        c = (b(null == n ? void 0 : n.label) || t.sendRailLabel).trim(),
        l = (b(null == a ? void 0 : a.label) || t.receiveRailLabel).trim(),
        u = c ? r.fee_label.replace("%s", c) : r.deposit_fee,
        s = w(null == e ? void 0 : e.deposit_fee, r, t.symbols),
        d = w(null == e ? void 0 : e.transfer_fee, r, t.symbols);
    if (i && i === o || c && c.toLowerCase() === l.toLowerCase()) {
        var v;
        if (s === r.free) v = d;
        else if (d === r.free) v = s;
        else if (s || d) {
            var f = m(null == e ? void 0 : e.deposit_fee) || r.not_provided,
                h = m(null == e ? void 0 : e.transfer_fee) || r.not_provided;
            v = "".concat(f, " + ").concat(h)
        }
        return [
            [u, v]
        ]
    }
    return [
        [u, s],
        [l ? r.fee_label.replace("%s", l) : r.transfer_fee, d]
    ]
}

function E(e, t, r) {
    null == t || "" === t ? e.querySelector(".hero-calc__placeholder") || e.replaceChildren(function(e) {
        var t = y("span", "hero-calc__placeholder");
        return t.setAttribute("role", "img"), t.setAttribute("aria-label", e.not_provided), t
    }(r)) : (e.textContent !== t || e.querySelector(".hero-calc__placeholder")) && (e.textContent = t)
}

function A(e, t, r, n) {
    for (; e.children.length > t.length;) e.lastElementChild.remove();
    t.forEach(function(t, a) {
        var i = s(t, 2),
            o = i[0],
            c = i[1],
            l = e.children[a];
        l || ((l = y("div", r)).append(y("small"), y("strong")), e.append(l)), l.firstElementChild.textContent !== o && (l.firstElementChild.textContent = o);
        var u = l.lastElementChild;
        u.classList.toggle("hero-calc__free", c === n.free), E(u, c, n)
    })
}

function q(e) {
    var t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : e,
        r = arguments.length > 2 ? arguments[2] : void 0;
    if (r && t.textContent.length <= 4) e.style.fontSize && (e.style.fontSize = "");
    else if (e.style.fontSize && (e.style.fontSize = ""), t.textContent) {
        var n = e.getBoundingClientRect().width;
        if (n) {
            var a = document.createRange();
            a.selectNodeContents(t);
            for (var i = parseFloat(getComputedStyle(e).fontSize), o = 0; o < 2 && i > 1; o++) {
                var c = null != r && r.clientWidth ? r.scrollWidth / r.clientWidth : 1,
                    l = Math.max(a.getBoundingClientRect().width / n, c);
                if (l <= 1.001) break;
                i = Math.max(1, Math.floor(i / l)), e.style.fontSize = "".concat(i, "px")
            }
        }
    }
}

function k(e, t, r, n, a) {
    var i, o, c = m(t.you_receive),
        l = (null === (i = t.you_receive) || void 0 === i ? void 0 : i.currency) === r.receiver,
        u = c && l ? p(t.you_receive) : c,
        s = c && String(t.you_receive.amount).split(".")[1];
    s && l ? a.payout.textContent === u && a.payout.querySelector(".hero-calc__payout-fraction") || a.payout.replaceChildren(document.createTextNode(u.slice(0, -s.length - 1)), y("span", "hero-calc__payout-fraction", u.slice(-s.length - 1))) : E(a.payout, u, n);
    var d = /^\d+(?:\.\d+)?$/.test(String(t.fx_rate)) && r.sender && r.receiver ? "1 ".concat(r.sender, " = ").concat(t.fx_rate, " ").concat(c ? t.you_receive.currency : r.receiver) : null;
    E(a.rateValue, d, n), a.rate.hidden = !1;
    var v, f = null === (o = x(t.receive_via)) || void 0 === o ? void 0 : o.label;
    if (f && !a.singleRail.hidden && (a.singleRail.textContent = f), t.arrives_in && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(String(t.arrives_in.value)) && b(t.arrives_in.unit)) {
        var h = String(t.arrives_in.unit),
            g = document.documentElement.lang.toLowerCase().startsWith("es") && {
                second: "segundo",
                seconds: "segundos",
                minute: "minuto",
                minutes: "minutos",
                hour: "hora",
                hours: "horas",
                day: "día",
                days: "días",
                week: "semana",
                weeks: "semanas"
            }[h] || h,
            _ = Number(t.arrives_in.value),
            w = r.arrivalPrefix,
            k = w.mode,
            T = w.min,
            C = w.max;
        v = "".concat("any" === k || _ >= T && _ <= C ? "< " : "").concat(t.arrives_in.value, " ").concat(g)
    }
    var L = e.querySelector(".hero-calc__fee-summary");
    L || (L = y("div", "hero-calc__fee-summary"), e.prepend(L)), L.removeAttribute("aria-hidden");
    var R = S(t, r, n);
    R.push([n.arrives_in, v]), A(L, R, "hero-calc__fee-column", n), q(a.payout)
}

function T(e) {
    var t = e && String(e.amount);
    if (!t || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(t)) return null;
    var r = t.split(".");
    return {
        integer: r[0],
        fraction: r[1] || ""
    }
}

function C(e, t) {
    var r = T(e),
        n = T(t);
    if (!r || !n || e.currency !== t.currency) return null;
    var a = Math.max(r.fraction.length, n.fraction.length),
        i = BigInt(r.integer + r.fraction.padEnd(a, "0")),
        o = BigInt(n.integer + n.fraction.padEnd(a, "0"));
    return i === o ? 0 : i > o ? 1 : -1
}

function L(e, t, r, n, a) {
    var i, o = arguments.length > 5 && void 0 !== arguments[5] && arguments[5],
        c = e.querySelector(".hero-calc__providers");
    c || ((c = y("div", "hero-calc__providers")).setAttribute("role", "region"), c.setAttribute("aria-label", n.compare_rates), e.prepend(c)), o && c.children.length && (t = u(c.children).map(function(e) {
        return {
            provider: e.dataset.provider
        }
    }));
    var l = t.find(function(e) {
            return "xplace" === e.provider
        }),
        s = t.filter(function(e) {
            var t;
            return (null === (t = e.you_receive) || void 0 === t ? void 0 : t.currency) === r.receiver && m(e.you_receive)
        }),
        d = l && s.filter(function(e) {
            return e.provider !== l.provider && null !== C(l.you_receive, e.you_receive)
        }),
        v = o && !c.classList.contains("hero-calc__providers--waiting") ? u(c.children).map(function(e) {
            return e.getBoundingClientRect().height
        }) : null,
        f = null != v && v.length ? c.scrollHeight : 0,
        h = null != v && v.length ? c.scrollTop : 0,
        p = new Map(u(c.children).filter(function(e) {
            return e.dataset.provider
        }).map(function(e) {
            return [e.dataset.provider, e]
        })),
        x = [];
    t.forEach(function(e, t) {
        var a, i, c = e.provider || "__waiting_".concat(t),
            l = p.get(c);
        if (!l) {
            (l = y("div", "hero-calc__provider")).dataset.provider = c;
            var u = y("div", "hero-calc__provider-heading");
            u.append(g("hero-calc__provider-icon", null, r.mediaHost), y("strong"));
            var d = y("div", "hero-calc__provider-payout");
            d.append(y("small", "", n.you_receive), y("strong"));
            var f = y("span", "hero-calc__provider-rate"),
                h = y("div", "hero-calc__provider-fees");
            l.append(u, d, f, h)
        }
        var q = s.filter(function(t) {
                return t.provider !== e.provider && null !== C(e.you_receive, t.you_receive)
            }),
            k = !0 === e.best_rate && q.length > 0 && q.every(function(t) {
                return C(e.you_receive, t.you_receive) >= 0
            }) && q.some(function(t) {
                return C(e.you_receive, t.you_receive) > 0
            });
        l.classList.toggle("hero-calc__provider--best", k), o && null != v && v[t] ? l.style.minHeight = "".concat(v[t], "px") : o || (l.style.minHeight = "", l.style.top = "");
        var T = l.children[0],
            L = T.querySelector("img"),
            R = _(e.icon_url, r.mediaHost);
        R && L.src !== R ? (L.classList.remove("is-loaded"), L.src = R) : !R && L.hasAttribute("src") && (L.classList.remove("is-loaded"), L.removeAttribute("src")), E(T.querySelector("strong"), b(e.name), n);
        var O = T.querySelector(".hero-calc__best");
        k && !O ? (O = y("span", "hero-calc__best", n.best_value), T.append(O)) : k || null === (a = O) || void 0 === a || a.remove(), E(l.children[1].querySelector("strong"), m(e.you_receive, r.symbols), n);
        var M = /^\d+(?:\.\d+)?$/.test(String(e.fx_rate)) ? "1 ".concat(r.sender, " = ").concat(e.fx_rate, " ").concat((null === (i = e.you_receive) || void 0 === i ? void 0 : i.currency) || r.receiver) : null;
        E(l.children[2], M, n);
        var N = S({
            deposit_fee: e.deposit_fee,
            transfer_fee: e.payout_fee
        }, r, n);
        N.splice(1, 0, [n.exchange_fee, w(e.exchange_fee, n, r.symbols)]), A(l.children[3], N, "hero-calc__provider-fee", n), x.push(l)
    }), c.classList.toggle("hero-calc__providers--waiting", o && x.length > 2), x.forEach(function(e, t) {
        c.children[t] !== e && c.insertBefore(e, c.children[t] || null)
    }), u(c.children).slice(x.length).forEach(function(e) {
        return e.remove()
    });
    var q = e.querySelector(".hero-calc__advantage"),
        k = null;
    if (l && null != d && d.length && !0 === l.best_rate && d.every(function(e) {
            return C(l.you_receive, e.you_receive) > 0
        })) {
        var L = d.reduce(function(e, t) {
            return C(e.you_receive, t.you_receive) <= 0 ? e : t
        });
        k = function(e, t) {
            var r = T(e),
                n = T(t);
            if (!r || !n || e.currency !== t.currency || C(e, t) <= 0) return null;
            var a = Math.max(r.fraction.length, n.fraction.length),
                i = (BigInt(r.integer + r.fraction.padEnd(a, "0")) - BigInt(n.integer + n.fraction.padEnd(a, "0"))).toString().padStart(a + 1, "0");
            return {
                amount: a ? "".concat(i.slice(0, -a), ".").concat(i.slice(-a)) : i,
                currency: e.currency
            }
        }(l.you_receive, L.you_receive)
    }
    k ? (q || (q = y("p", "hero-calc__advantage")), q.textContent = n.more_with.replace("%s", m(k, r.symbols)), x.find(function(e) {
        return e.dataset.provider === l.provider
    }).append(q)) : null === (i = q) || void 0 === i || i.remove();
    var R = o && (null == v ? void 0 : v.length) > 2 ? x.at(-1).getBoundingClientRect().height : 0,
        O = c.scrollHeight,
        M = c.clientHeight,
        N = c.scrollTop,
        I = (null == v ? void 0 : v.length) > 2 ? Math.max(0, f - O) : 0;
    I && (x.at(-1).style.minHeight = "".concat(Math.ceil(R + I), "px")), c.tabIndex = O + I > M + 1 ? 0 : -1, o && (null == v ? void 0 : v.length) > 2 ? c.scrollTop = h : o || (c.scrollTop = Math.min(N, Math.max(0, O - M))), a.rate.hidden = !0, a.payout.textContent = ""
}

function R(e, t, r) {
    for (var n = e.querySelector(".hero-currencies__track"), a = n.parentElement, i = new Map, o = 0, c = [].concat(u(t.sender_currencies), u(t.receive_currencies)); o < c.length; o++) {
        var d = c[o],
            v = _(d.flag_url, r);
        !v && i.has(d.code) || i.set(d.code, v)
    }
    var f, h = l(i);
    try {
        var p = function() {
            var e = s(f.value, 2),
                t = e[0],
                r = e[1],
                a = y("li", "hero-currencies__item");
            a.dataset.currency = t;
            var i = document.createElement("img");
            i.alt = "", i.addEventListener("error", function() {
                return i.removeAttribute("src")
            }, {
                once: !0
            }), r && (i.src = r), a.append(i, t), n.append(a)
        };
        for (h.s(); !(f = h.n()).done;) p()
    } catch (e) {
        h.e(e)
    } finally {
        h.f()
    }
    e.hidden = !1;
    var m = window.matchMedia("(max-width: 900px)"),
        g = window.matchMedia("(max-width: 600px)"),
        b = n.querySelector('[data-currency="EUR"]'),
        w = function() {
            if (m.matches && b) {
                var e = b.offsetLeft - n.offsetLeft + (g.matches ? b.offsetWidth / 2 : 0);
                n.scrollLeft = e - n.clientWidth / 2
            } else n.scrollLeft = 0
        };
    g.addEventListener("change", w), n.addEventListener("keydown", function(e) {
        "Home" !== e.key && "End" !== e.key || (e.preventDefault(), n.scrollLeft = "Home" === e.key ? 0 : n.scrollWidth - n.clientWidth)
    });
    var x = e.querySelectorAll("[data-slide]"),
        S = 0,
        E = function() {
            var e = n.scrollLeft,
                t = n.scrollWidth - n.clientWidth - e;
            n.style.setProperty("--currency-fade-start", "".concat(Math.max(0, Math.min(S, e)), "px")), n.style.setProperty("--currency-fade-end", "".concat(Math.max(0, Math.min(S, t)), "px"))
        },
        A = function() {
            var e = getComputedStyle(n);
            S = parseFloat(e.columnGap);
            var t = parseFloat(e.getPropertyValue("--currency-item-width")),
                r = parseFloat(e.getPropertyValue("--currency-size")),
                o = t + S,
                c = m.matches ? 0 : 2 * (r + S),
                l = Math.max(1, Math.floor((a.clientWidth - c - S) / o)),
                u = Math.min(i.size, l, m.matches ? 1 / 0 : 3);
            n.style.setProperty("--currency-track", "".concat(u * o + S, "px"));
            var s = i.size > u;
            n.tabIndex = s ? 0 : -1, x.forEach(function(e) {
                e.hidden = !s
            }), E()
        };
    n.addEventListener("scroll", E, {
        passive: !0
    }), new ResizeObserver(A).observe(a), m.addEventListener("change", function() {
        A(), w()
    }), A(), w(), x.forEach(function(e) {
        e.addEventListener("click", function() {
            var t = Number(e.dataset.slide),
                r = n.scrollWidth - n.clientWidth,
                a = n.scrollLeft,
                i = a + t * (n.clientWidth - S);
            t < 0 && a < 1 && (i = r), t > 0 && a >= r - 1 && (i = 0), n.scrollTo({
                left: i,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
            })
        })
    })
}
var O = new WeakMap,
    M = 0;
r("ctsp/hero-calculator", {
    state: {
        get amountValue() {
            return e().amount
        },
        get quoteSelected() {
            return "quote" === e().activeTab
        },
        get compareSelected() {
            return "compare" === e().activeTab
        },
        get quoteTabIndex() {
            return "quote" === e().activeTab ? 0 : -1
        },
        get compareTabIndex() {
            return "compare" === e().activeTab ? 0 : -1
        },
        get amountInvalid() {
            return e().invalid ? "true" : null
        },
        get validationHidden() {
            return !e().invalid
        }
    },
    callbacks: {
        init: function() {
            var r = t().ref;
            O.has(r) || O.set(r, function(e, t, r) {
                var n, i = e.dataset.apiBase;
                if (i && /^https:\/\/(?:back-stage|back)\.x\.place\/api\/v1\/public\/inbound-quote\/$/.test(i)) {
                    var o, l = new URL(i).host;
                    try {
                        o = JSON.parse(e.dataset.copy)
                    } catch (e) {
                        return
                    }
                    if (o && o.loading && o.retry) {
                        var d, v, m = e.dataset.arrivalPrefix,
                            w = {
                                mode: m,
                                min: NaN,
                                max: NaN
                            };
                        "exact" !== m && "range" !== m || (w.min = Number((null === (d = e.dataset.arrivalMin) || void 0 === d ? void 0 : d.trim()) || NaN), w.max = Number((null === (v = e.dataset.arrivalMax) || void 0 === v ? void 0 : v.trim()) || NaN));
                        var x = e.parentElement,
                            S = x.querySelector(".hero-currencies"),
                            A = Object.fromEntries(["amount", "sender", "sendRail", "receiver", "receiveRail"].map(function(t) {
                                return [t, e.querySelector('[data-field="'.concat(t, '"]'))]
                            })),
                            T = e.querySelector("[data-result]");
                        null == T || null === (n = T.querySelector(".hero-calc__no-js")) || void 0 === n || n.remove();
                        var C = e.querySelector("[data-rate]"),
                            O = {
                                payout: e.querySelector("[data-payout]"),
                                rate: C,
                                rateValue: (null == C ? void 0 : C.querySelector("[data-rate-value]")) || C,
                                singleRail: e.querySelector("[data-single-rail]")
                            },
                            M = {
                                sender: e.querySelector("[data-flag=sender]"),
                                receiver: e.querySelector("[data-flag=receiver]")
                            };
                        if (!Object.values(A).some(function(e) {
                                return !e
                            }) && T && O.payout && O.rate) {
                            t.amount = A.amount.value, Object.values(M).forEach(function(e) {
                                e.hidden = !1
                            }), e.querySelectorAll("select").forEach(function(e) {
                                e.disabled = !0
                            }), e.addEventListener("load", function(e) {
                                var t, r;
                                null !== (t = (r = e.target).matches) && void 0 !== t && t.call(r, "img[data-flag], .hero-calc__provider-icon, .hero-calc__choice-flag") && e.target.classList.add("is-loaded")
                            }, !0), e.addEventListener("error", function(e) {
                                var t, r;
                                null !== (t = (r = e.target).matches) && void 0 !== t && t.call(r, "img[data-flag], .hero-calc__provider-icon, .hero-calc__choice-flag") && (e.target.classList.remove("is-loaded"), e.target.removeAttribute("src"))
                            }, !0);
                            var N, I, j, H, P, W = e.querySelector("[data-validation]"),
                                B = u(e.querySelectorAll('[role="tab"]')),
                                F = "hero-calc-".concat(r);
                            T.id = "".concat(F, "-panel"), B.length && (T.setAttribute("role", "tabpanel"), T.setAttribute("tabindex", "0")), A.amount.setAttribute("aria-describedby", "".concat(F, "-validation")), W.id = "".concat(F, "-validation"), B.forEach(function(e) {
                                e.id = "".concat(F, "-").concat(e.dataset.tab), e.setAttribute("aria-controls", T.id)
                            }), t.activeTab = "compare" === e.dataset.activeTab ? "compare" : "quote";
                            var z = 0,
                                D = 0,
                                $ = 0,
                                G = 0,
                                U = function() {
                                    return S ? S.getBoundingClientRect().height + parseFloat(getComputedStyle(S).marginTop) : parseFloat(getComputedStyle(x).paddingBottom)
                                },
                                V = function() {
                                    e.classList.remove("is-height-locked"), x.style.height = "", $ = 0
                                },
                                K = function() {
                                    var e = T.querySelector(".hero-calc__providers");
                                    e && (e.tabIndex = e.scrollHeight > e.clientHeight + 1 ? 0 : -1)
                                },
                                J = function() {
                                    if (2 === B.length && !e.classList.contains("is-height-locked")) {
                                        var t = $ || e.getBoundingClientRect().height,
                                            r = U();
                                        e.style.setProperty("--hero-calc-base-height", "".concat(t, "px")), e.style.setProperty("--hero-calc-slider-space", "".concat(r, "px")), x.style.height = "".concat(t + r, "px"), e.classList.add("is-height-locked"), G = window.innerWidth
                                    }
                                },
                                Z = function() {
                                    2 === B.length && (J(), e.classList.add("is-expanded"), S && (S.inert = !0, S.setAttribute("aria-hidden", "true")), K())
                                };
                            window.addEventListener("resize", function() {
                                if (e.classList.contains("is-height-locked") && window.innerWidth !== G)
                                    if (G = window.innerWidth, "quote" !== t.activeTab) {
                                        var r = U();
                                        e.style.setProperty("--hero-calc-slider-space", "".concat(r, "px")), x.style.height = "".concat($ + r, "px"), K()
                                    } else V()
                            }), e.addEventListener("transitionend", function(t) {
                                t.target === e && "height" === t.propertyName && K()
                            });
                            var Q = function() {
                                    var e, r, n, a, i, o;
                                    return {
                                        sender: t.sender,
                                        sendRail: t.sendRail,
                                        receiver: t.receiver,
                                        receiveRail: t.receiveRail,
                                        sendRailLabel: (null === (e = A.sendRail.selectedOptions[0]) || void 0 === e ? void 0 : e.textContent) || "",
                                        receiveRailLabel: (null === (r = A.receiveRail.selectedOptions[0]) || void 0 === r ? void 0 : r.textContent) || "",
                                        symbols: Object.fromEntries([].concat(u((null === (n = N) || void 0 === n ? void 0 : n.sender_currencies) || []), u((null === (a = N) || void 0 === a ? void 0 : a.receive_currencies) || [])).filter(function(e) {
                                            return b(e.symbol)
                                        }).map(function(e) {
                                            return [e.code, e.symbol]
                                        })),
                                        mediaHost: l,
                                        arrivalPrefix: w,
                                        amount: h(t.amount, Number(null !== (i = null === (o = N) || void 0 === o || null === (o = o.sender_currencies.find(function(e) {
                                            return e.code === t.sender
                                        })) || void 0 === o ? void 0 : o.decimals) && void 0 !== i ? i : 2))
                                    }
                                },
                                X = function() {
                                    var r;
                                    e.classList.remove("is-confirmed"), z += 1, clearTimeout(j), null === (r = H) || void 0 === r || r.abort(), E(O.rateValue, null, o), O.rate.hidden = "quote" !== t.activeTab, "quote" === t.activeTab ? E(O.payout, null, o) : O.payout.textContent = ""
                                },
                                Y = function(r) {
                                    var n, a, i, c = arguments.length > 1 && void 0 !== arguments[1] && arguments[1],
                                        l = !(arguments.length > 2 && void 0 !== arguments[2]) || arguments[2];
                                    if (t.retry = c, l)
                                        if (T.dataset.pendingTab === t.activeTab);
                                        else if ("quote" === t.activeTab) {
                                        var u, s;
                                        T.style.minHeight = "", null === (u = T.querySelector(".hero-calc__providers")) || void 0 === u || u.remove(), null === (s = T.querySelector(".hero-calc__advantage")) || void 0 === s || s.remove(), k(T, {}, Q(), o, O)
                                    } else {
                                        var d;
                                        null === (d = T.querySelector(".hero-calc__fee-summary")) || void 0 === d || d.remove();
                                        var v = I,
                                            f = v && v.width === T.clientWidth ? "".concat(v.height, "px") : "";
                                        L(T, 2 === (null == v ? void 0 : v.rows) ? [{}, {}] : [{}], Q(), o, O, !0), T.style.minHeight = e.classList.contains("is-height-locked") ? "" : f
                                    } else delete T.dataset.pendingTab, T.style.minHeight = "", null === (a = T.querySelector(".hero-calc__providers, .hero-calc__fee-summary")) || void 0 === a || a.remove(), null === (i = T.querySelector(".hero-calc__advantage")) || void 0 === i || i.remove();
                                    l && (T.dataset.pendingTab = t.activeTab);
                                    var h = l && !c && r !== o.enter_valid ? "screen-reader-text" : "hero-calc__message",
                                        p = T.querySelector("[data-result-message]");
                                    p || ((p = y("p")).dataset.resultMessage = "", T.append(p)), p.className !== h && (p.className = h), p.textContent !== r && (p.textContent = r);
                                    var m = T.querySelector(".hero-calc__retry");
                                    c && !m ? ((m = y("button", "hero-calc__retry", o.retry)).type = "button", T.append(m)) : c || null === (n = m) || void 0 === n || n.remove()
                                },
                                ee = function(r) {
                                    var n, a;
                                    "compare" !== r || "quote" !== t.activeTab || e.classList.contains("is-height-locked") || ($ = e.getBoundingClientRect().height, J()), t.activeTab = r, delete T.dataset.pendingTab, B.length && T.setAttribute("aria-labelledby", "".concat(F, "-").concat(r)), e.dataset.activeTab = r, "quote" === r && (e.classList.remove("is-expanded"), S && (S.inert = !1, S.removeAttribute("aria-hidden"))), null === (n = T.querySelector("[data-result-message]")) || void 0 === n || n.remove(), null === (a = T.querySelector(".hero-calc__retry")) || void 0 === a || a.remove(), O.rate.hidden = "quote" !== r, "quote" !== r && (O.payout.textContent = ""), X(), N ? we() : D && Y(t.optionsFailed ? o.unavailable : o.loading, t.optionsFailed)
                                },
                                te = new Map,
                                re = y("span", "hero-calc__amount-display");
                            re.setAttribute("aria-hidden", "true"), A.amount.after(re);
                            var ne = function() {
                                    return q(A.amount.parentElement, re, A.amount)
                                },
                                ae = function() {
                                    var e, r, n = h(t.amount, Number(null !== (e = null === (r = N) || void 0 === r || null === (r = r.sender_currencies.find(function(e) {
                                        return e.code === t.sender
                                    })) || void 0 === r ? void 0 : r.decimals) && void 0 !== e ? e : 2));
                                    re.textContent = n ? p({
                                        amount: n
                                    }) : A.amount.value, ne()
                                },
                                ie = function() {
                                    ne(), q(O.payout)
                                },
                                oe = new ResizeObserver(function() {
                                    return requestAnimationFrame(ie)
                                });
                            e.querySelectorAll(".hero-calc__money-row, .hero-calc__currency").forEach(function(e) {
                                return oe.observe(e)
                            }), document.fonts.ready.then(ie), ae();
                            var ce = e.closest(".global-hero__content"),
                                le = null == ce ? void 0 : ce.closest(".global-hero");
                            if (le) {
                                var ue = function() {
                                    var e = x.getBoundingClientRect().bottom - le.getBoundingClientRect().top;
                                    le.style.setProperty("--hero-transfer-height", "".concat(Math.ceil(e + 24), "px"))
                                };
                                new ResizeObserver(ue).observe(x);
                                for (var se = 0, de = ["(max-width: 340px)", "(max-width: 600px)", "(max-width: 900px)", "(min-width: 1800px)"]; se < de.length; se++) {
                                    var ve = de[se];
                                    window.matchMedia(ve).addEventListener("change", ue)
                                }
                                ue()
                            }
                            return ee(t.activeTab), be(), {
                                fields: A,
                                tabs: B,
                                pickers: te,
                                chooseTab: ee,
                                updateCurrencies: ye,
                                updateRails: ge,
                                updateAmountDisplay: ae,
                                changed: function() {
                                    if (N)
                                        if (arguments.length > 0 && void 0 !== arguments[0] && arguments[0]) {
                                            I = void 0, T.style.minHeight = "", delete T.dataset.pendingTab;
                                            var e = T.querySelector(".hero-calc__providers");
                                            e && (e.scrollTop = 0, e.remove()), we()
                                        } else X(), Y(o.updating), j = setTimeout(we, 350)
                                },
                                request: we,
                                loadOptions: be,
                                syncPicker: pe,
                                optionsReady: function() {
                                    return !!N
                                }
                            }
                        }
                    }
                }

                function fe(e, t, r) {
                    return he.apply(this, arguments)
                }

                function he() {
                    return (he = c(a().m(function e(t, r, n) {
                        var o, c;
                        return a().w(function(e) {
                            for (;;) switch (e.n) {
                                case 0:
                                    return o = new URL(t, i), r && Object.entries(r).forEach(function(e) {
                                        var t = s(e, 2),
                                            r = t[0],
                                            n = t[1];
                                        return o.searchParams.set(r, n)
                                    }), e.n = 1, fetch(o, {
                                        method: "GET",
                                        credentials: "omit",
                                        signal: n
                                    });
                                case 1:
                                    if ((c = e.v).ok) {
                                        e.n = 2;
                                        break
                                    }
                                    throw Error("HTTP ".concat(c.status));
                                case 2:
                                    return e.a(2, c.json())
                            }
                        }, e)
                    }))).apply(this, arguments)
                }

                function pe(e, t) {
                    var r, n = te.get(e);
                    if (!n) {
                        var a = y("button", "hero-calc__picker-button");
                        a.type = "button";
                        var i = y("div", "hero-calc__listbox");
                        i.setAttribute("role", "listbox"), i.setAttribute("aria-label", e.getAttribute("aria-label")), i.hidden = !0, a.setAttribute("aria-expanded", "false"), a.setAttribute("aria-haspopup", "listbox");
                        var o = function() {
                            i.hidden = !0, a.setAttribute("aria-expanded", "false")
                        };
                        e.hidden = !0, e.after(a, i), n = {
                            button: a,
                            list: i,
                            close: o,
                            toggle: function() {
                                var e = i.hidden;
                                if (te.forEach(function(e) {
                                        return e.close()
                                    }), i.hidden = !e, a.setAttribute("aria-expanded", String(e)), e) {
                                    var t = i.querySelector('[aria-selected="true"]');
                                    null == t || t.focus(), null == t || t.scrollIntoView({
                                        block: "nearest"
                                    })
                                }
                            },
                            onKeydown: function(e) {
                                var t, r, n = u(i.querySelectorAll('[role="option"]'));
                                if ("Escape" === e.key) return e.preventDefault(), o(), void a.focus();
                                if ("Tab" !== e.key) {
                                    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
                                        e.preventDefault();
                                        var c = n.indexOf(document.activeElement),
                                            l = "Home" === e.key ? 0 : "End" === e.key ? n.length - 1 : (c + ("ArrowDown" === e.key ? 1 : -1) + n.length) % n.length;
                                        null === (t = n[l]) || void 0 === t || t.focus(), null === (r = n[l]) || void 0 === r || r.scrollIntoView({
                                            block: "nearest"
                                        })
                                    }
                                } else setTimeout(o, 0)
                            },
                            items: []
                        }, te.set(e, n)
                    }
                    n.items = t;
                    var c = t.find(function(t) {
                        return t.code === e.value
                    });
                    n.button.disabled = !c, n.button.textContent = c ? c.label || c.code : "", n.button.setAttribute("aria-label", "".concat(e.getAttribute("aria-label"), ": ").concat(n.button.textContent)), (r = n.list).replaceChildren.apply(r, u(t.map(function(t) {
                        var r = y("button", "hero-calc__choice");
                        if (r.type = "button", r.tabIndex = -1, r.setAttribute("role", "option"), r.setAttribute("aria-selected", String(t.code === e.value)), t.name ? r.append(g("hero-calc__choice-flag", t.flag_url, l), y("strong", "", t.code), y("span", "", t.name)) : r.append(y("span", "", t.label)), !t.name && t.code === e.value) {
                            var n = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
                                a = document.createElementNS("http://www.w3.org/2000/svg", "use");
                            n.classList.add("hero-calc__choice-check"), n.setAttribute("aria-hidden", "true"), a.setAttribute("href", "#ctsp-icon-calculator-check"), n.append(a), r.append(n)
                        }
                        return r.dataset.choice = t.code, r
                    })))
                }

                function me(e, r, n) {
                    var a;
                    e.disabled = !r.length, e.replaceChildren.apply(e, u(r.map(function(e) {
                        var t = document.createElement("option");
                        return t.value = e.code, t.textContent = e.name ? "".concat(e.code, " · ").concat(e.name) : e.label, t
                    }))), e.value = r.some(function(e) {
                        return e.code === n
                    }) ? n : (null === (a = r[0]) || void 0 === a ? void 0 : a.code) || "", t[e.dataset.field] = e.value, pe(e, r)
                }

                function ye(e, t) {
                    var r = N.sender_currencies,
                        n = N.receive_currencies,
                        a = r.filter(function(e) {
                            return n.some(function(t) {
                                return t.code !== e.code
                            })
                        }),
                        i = a.find(function(t) {
                            return t.code === e
                        }) || a.find(function(e) {
                            return e.rails.length
                        }) || a[0] || r[0],
                        o = n.filter(function(e) {
                            return e.code !== i.code
                        }),
                        c = o.find(function(e) {
                            return e.code === t
                        }) || o.find(function(e) {
                            return e.rails.length
                        });
                    me(A.receiver, o, null == c ? void 0 : c.code), me(A.sender, r.filter(function(e) {
                        return e.code !== A.receiver.value
                    }), i.code)
                }

                function ge() {
                    var t, r = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : A.sendRail.value,
                        n = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : A.receiveRail.value,
                        a = N.sender_currencies.find(function(e) {
                            return e.code === A.sender.value
                        }),
                        i = N.receive_currencies.find(function(e) {
                            return e.code === A.receiver.value
                        });
                    me(A.sendRail, (null == a ? void 0 : a.rails) || [], r), me(A.receiveRail, (null == i ? void 0 : i.rails) || [], n);
                    for (var o = 0, c = [
                            ["sender", a],
                            ["receiver", i]
                        ]; o < c.length; o++) {
                        var u = s(c[o], 2),
                            d = u[0],
                            v = u[1],
                            f = _(null == v ? void 0 : v.flag_url, l);
                        f && M[d].src !== f ? (M[d].classList.remove("is-loaded"), M[d].src = f) : f || (M[d].classList.remove("is-loaded"), M[d].removeAttribute("src"))
                    }
                    var h = e.querySelector("[data-single-rail]");
                    h.hidden = 1 !== ((null == i || null === (t = i.rails) || void 0 === t ? void 0 : t.length) || 0), te.get(A.receiveRail).button.hidden = !h.hidden, h.hidden || (h.textContent = i.rails[0].label)
                }

                function be() {
                    return _e.apply(this, arguments)
                }

                function _e() {
                    return (_e = c(a().m(function r() {
                        var n, i, c, u, s, d, v;
                        return a().w(function(r) {
                            for (;;) switch (r.p = r.n) {
                                case 0:
                                    return t.optionsFailed = !1, null === (n = P) || void 0 === n || n.abort(), i = ++D, P = new AbortController, c = P, u = setTimeout(function() {
                                        return c.abort()
                                    }, 12e3), Y(o.loading), r.p = 1, r.n = 2, fe("options/", null, c.signal);
                                case 2:
                                    if (s = r.v, i === D) {
                                        r.n = 3;
                                        break
                                    }
                                    return r.a(2);
                                case 3:
                                    if (d = function(e) {
                                            return e && f.test(e.code) && b(e.name) && Number.isInteger(e.decimals) && e.decimals >= 0 && e.decimals <= 6 && Array.isArray(e.rails) && e.rails.every(function(e) {
                                                return e && b(e.code) && b(e.label)
                                            })
                                        }, Array.isArray(s.sender_currencies) && Array.isArray(s.receive_currencies) && s.defaults && s.sender_currencies.length && s.receive_currencies.length && s.sender_currencies.every(d) && s.receive_currencies.every(d)) {
                                        r.n = 4;
                                        break
                                    }
                                    throw Error("Invalid options response");
                                case 4:
                                    N = s, S && R(S, s, l), "compare" === t.activeTab ? (e.classList.remove("is-height-locked"), J()) : e.classList.contains("is-height-locked") && V(), 2 === (v = (e.dataset.defaultPair || "").trim().toUpperCase().split(/\s*\/\s*/)).length && v[0] !== v[1] && s.sender_currencies.some(function(e) {
                                        return e.code === v[0] && e.rails.length
                                    }) && s.receive_currencies.some(function(e) {
                                        return e.code === v[1] && e.rails.length
                                    }) ? ye(v[0], v[1]) : ye(s.defaults.sender_currency, s.defaults.receive_currency), ge(s.defaults.send_via, s.defaults.receive_via), we(), r.n = 6;
                                    break;
                                case 5:
                                    r.p = 5, r.v, i === D && (t.optionsFailed = !0, Y(o.unavailable, !0));
                                case 6:
                                    return r.p = 6, clearTimeout(u), r.f(6);
                                case 7:
                                    return r.a(2)
                            }
                        }, r, null, [
                            [1, 5, 6, 7]
                        ])
                    }))).apply(this, arguments)
                }

                function we() {
                    return xe.apply(this, arguments)
                }

                function xe() {
                    return (xe = c(a().m(function r() {
                        var n, i, c, l, u, s, d, v, f, h, p, m;
                        return a().w(function(r) {
                            for (;;) switch (r.p = r.n) {
                                case 0:
                                    if (X(), n = z, (i = Q()).amount) {
                                        r.n = 1;
                                        break
                                    }
                                    return t.invalid = !0, W.textContent = o.validation, Y(o.enter_valid), r.a(2);
                                case 1:
                                    if (i.sender && i.receiver && i.sender !== i.receiver && i.sendRail && i.receiveRail) {
                                        r.n = 2;
                                        break
                                    }
                                    return Y(o.route_unavailable, !1, !1), r.a(2);
                                case 2:
                                    return t.invalid = !1, c = {
                                        sender_currency: i.sender,
                                        send_via: i.sendRail,
                                        receive_currency: i.receiver,
                                        receive_via: i.receiveRail,
                                        sender_amount: i.amount
                                    }, H = new AbortController, l = H, u = setTimeout(function() {
                                        return l.abort()
                                    }, 12e3), Y(o.loading), r.p = 3, r.n = 4, fe("quote" === t.activeTab ? "" : "compare/", c, l.signal);
                                case 4:
                                    if (s = r.v, n === z) {
                                        r.n = 5;
                                        break
                                    }
                                    return r.a(2);
                                case 5:
                                    if ("quote" !== t.activeTab) {
                                        r.n = 7;
                                        break
                                    }
                                    if (s && ["you_receive", "fx_rate", "deposit_fee", "transfer_fee", "arrives_in"].some(function(e) {
                                            return Object.hasOwn(s, e)
                                        })) {
                                        r.n = 6;
                                        break
                                    }
                                    throw Error("Invalid quote response");
                                case 6:
                                    delete T.dataset.pendingTab, null === (d = T.querySelector("[data-result-message]")) || void 0 === d || d.remove(), null === (v = T.querySelector(".hero-calc__retry")) || void 0 === v || v.remove(), k(T, s, i, o, O), e.classList.add("is-confirmed"), r.n = 9;
                                    break;
                                case 7:
                                    if (null != (m = null == s || null === (f = s.providers) || void 0 === f ? void 0 : f.filter(function(e) {
                                            return e && b(e.provider)
                                        })) && m.length) {
                                        r.n = 8;
                                        break
                                    }
                                    throw Error("No comparison rates available");
                                case 8:
                                    T.style.minHeight = "", delete T.dataset.pendingTab, null === (h = T.querySelector("[data-result-message]")) || void 0 === h || h.remove(), null === (p = T.querySelector(".hero-calc__retry")) || void 0 === p || p.remove(), L(T, m, i, o, O), m.length > 1 && Z(), e.classList.add("is-confirmed"), I = {
                                        rows: Math.min(2, m.length),
                                        width: T.clientWidth,
                                        height: T.getBoundingClientRect().height
                                    };
                                case 9:
                                    r.n = 11;
                                    break;
                                case 10:
                                    r.p = 10, r.v, n === z && Y(o.unavailable, !0);
                                case 11:
                                    return r.p = 11, clearTimeout(u), r.f(11);
                                case 12:
                                    return r.a(2)
                            }
                        }, r, null, [
                            [3, 10, 11, 12]
                        ])
                    }))).apply(this, arguments)
                }
            }(r, e(), M++))
        }
    },
    actions: {
        click: n(function(r) {
            var n = t().ref,
                a = O.get(n);
            if (a) {
                var i = r.target,
                    o = i.closest("[data-tab]");
                if (o && n.contains(o)) a.chooseTab(o.dataset.tab);
                else {
                    var c = i.closest(".hero-calc__retry");
                    if (c && n.contains(c) && e().retry) a.optionsReady() ? a.request() : a.loadOptions();
                    else {
                        var u, d = l(a.pickers);
                        try {
                            for (d.s(); !(u = d.n()).done;) {
                                var v = s(u.value, 2),
                                    f = v[0],
                                    h = v[1];
                                if (h.button.contains(i)) return void h.toggle();
                                var p = i.closest("[data-choice]");
                                if (p && h.list.contains(p)) return f.value = p.dataset.choice, e()[f.dataset.field] = f.value, h.close(), a.syncPicker(f, h.items), f.dispatchEvent(new Event("change", {
                                    bubbles: !0
                                })), void h.button.focus()
                            }
                        } catch (e) {
                            d.e(e)
                        } finally {
                            d.f()
                        }
                        a.pickers.forEach(function(e) {
                            return e.close()
                        })
                    }
                }
            }
        }),
        input: n(function(r) {
            var n = O.get(t().ref);
            n && r.target === n.fields.amount && (e().amount = n.fields.amount.value, n.updateAmountDisplay(), n.changed())
        }),
        change: n(function(r) {
            var n = O.get(t().ref);
            if (n && Object.values(n.fields).includes(r.target)) {
                var a = r.target;
                if (a !== n.fields.amount) {
                    if (e()[a.dataset.field] = a.value, a === n.fields.sender || a === n.fields.receiver) {
                        if (!n.optionsReady()) return;
                        n.updateCurrencies(n.fields.sender.value, n.fields.receiver.value), n.updateRails(), n.updateAmountDisplay()
                    }
                    n.changed(!0)
                }
            }
        }),
        keydown: n(function(e) {
            var r = t().ref,
                n = O.get(r);
            if (n) {
                var a = n.tabs.indexOf(e.target);
                if (-1 !== a && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                    e.preventDefault();
                    var i = "Home" === e.key ? 0 : "End" === e.key ? n.tabs.length - 1 : (a + ("ArrowRight" === e.key ? 1 : -1) + n.tabs.length) % n.tabs.length;
                    return n.tabs[i].focus(), void n.chooseTab(n.tabs[i].dataset.tab)
                }
                n.pickers.forEach(function(t) {
                    t.list.contains(e.target) && t.onKeydown(e)
                })
            }
        }),
        dismiss: n(function(e) {
            var r;
            null === (r = O.get(t().ref)) || void 0 === r || r.pickers.forEach(function(t) {
                t.button.contains(e.target) || t.list.contains(e.target) || t.close()
            })
        })
    }
});