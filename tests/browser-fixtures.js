/* Real DOM checks against representative layouts, not captured live-site snapshots. */
(function () {
    const fixture = document.getElementById("fixture");
    const result = document.getElementById("result");
    let checks = 0;
    function assert(condition, message) { checks++; if (!condition) throw new Error(message); }
    const settings = { ...ChessAlert.DEFAULTS, username: "alice" };
    const lichess = new URL("https://lichess.org/abcdefgh1234");
    const chess = new URL("https://www.chess.com/game/live/123456");
    try {
        fixture.innerHTML = `<div class="round__app"><div class="ruser-top"><a href="/@/bob">Bob</a></div>
            <div class="rclock-top rclock-black"><div class="time">01:00:00</div></div>
            <div class="ruser-bottom"><a href="/@/alice">Alice</a></div>
            <div class="rclock-bottom rclock-white running"><div class="time">00<sep>:</sep>05<tenths><sep>.</sep>5</tenths></div></div></div>`;
        let game = ChessAlertSites.read(settings, document, lichess);
        assert(game.state === "ready" && game.seconds === 5.5 && game.running, "Lichess nested tenths and username");
        const key = game.key;
        for (const prefix of ["ruser", "rclock"]) {
            const top = fixture.querySelector(`.${prefix}-top`), bottom = fixture.querySelector(`.${prefix}-bottom`);
            top.classList.replace(`${prefix}-top`, `${prefix}-bottom`);
            bottom.classList.replace(`${prefix}-bottom`, `${prefix}-top`);
        }
        game = ChessAlertSites.read(settings, document, lichess);
        assert(game.key === key && game.seconds === 5.5 && game.running, "Flipping does not change player or session");
        game = ChessAlertSites.read({ ...settings, clockColor: "black" }, document, lichess);
        assert(game.seconds === 3600 && !game.running, "Manual color follows color, not screen position");
        game = ChessAlertSites.read({ ...settings, username: "viewer" }, document, lichess);
        assert(game.state === "identity", "Spectators do not get another player's automatic alerts");
        fixture.querySelector(".round__app").insertAdjacentHTML("beforeend", '<div class="result-wrap">1-0</div>');
        assert(ChessAlertSites.read(settings, document, lichess).ended, "Lichess game end");
        fixture.querySelector(".rclock-white .time").textContent = "five seconds";
        fixture.querySelector(".result-wrap").remove();
        assert(ChessAlertSites.read(settings, document, lichess).state === "format", "Unknown formats fail closed");
        fixture.querySelector(".rclock-white .time").textContent = "0:05";
        fixture.insertAdjacentHTML("beforeend", '<a id="user_tag" href="/@/ALICE"><span class="utitle">GM</span> Alice</a>');
        game = ChessAlertSites.read({ ...settings, username: "" }, document, lichess);
        assert(game.state === "ready" && game.seconds === 5, "Lichess automatic account uses profile URL without title text");
        fixture.querySelector("#user_tag").removeAttribute("href");
        fixture.querySelector("#user_tag").textContent = " Alice ";
        assert(ChessAlertSites.read({ ...settings, username: "" }, document, lichess).state === "ready", "Lichess plain account label remains supported");
        fixture.innerHTML = `<div class="board-layout-component"><div id="board-layout-main"></div><div id="board-layout-player">
            <div id="player-top"><a href="/member/alice">Alice</a></div>
            <div class="clock-top clock-black clock-player-turn"><span class="clock-time-monospace">0:04.9</span></div>
            <div id="player-bottom"><a href="/member/bob">Bob</a></div>
            <div class="clock-bottom clock-white"><span class="clock-time-monospace">1:25</span></div></div></div>`;
        game = ChessAlertSites.read(settings, document, chess);
        assert(game.state === "ready" && game.seconds === 4.9 && game.running, "Chess.com top player and nested layout");
        fixture.insertAdjacentHTML("beforeend", '<div class="game-over-component">Game over</div>');
        assert(ChessAlertSites.read(settings, document, chess).ended, "Chess.com game end");
        fixture.innerHTML = `<nav id="sidebar-main-menu"><div data-interaction="profile"><a href="https://www.chess.com/member/ALICE">My profile</a></div></nav>
            <div class="player-top"><a href="/member/stale">Old board</a></div>
            <div class="board-layout-component"><div class="player-top">
                <span data-user-block-part="title">GM</span><div role="button" data-test-element="user-tagline-username"> Alice </div>
                <span data-user-block-part="rating">2300</span>
                <div class="clock-top clock-black clock-player-turn"><span class="clock-time-monospace">0:04.9</span></div></div>
                <div class="player-bottom"><div role="button" data-user-block-part="username">Bob</div>
                <div class="clock-bottom clock-white"><span class="clock-time-monospace">1:25</span></div></div></div>`;
        const automatic = { ...settings, username: "" };
        game = ChessAlertSites.read(automatic, document, chess);
        assert(game.state === "ready" && game.seconds === 4.9 && game.running, "Chess.com automatic account matches button username within game, ignoring title, rating and other boards");
        const automaticKey = game.key;
        fixture.querySelector("nav").innerHTML = '<a data-user-activity-key="profile" href="https://www.chess.com/member/ALICE"><h2>Alice</h2></a>';
        assert(ChessAlertSites.read(automatic, document, chess).seconds === 4.9, "Signed-in Chess.com sidebar profile activity marker (live layout)");
        fixture.insertAdjacentHTML("beforeend", '<div class="move-list-row"><div class="node main-line-ply" data-node="0-0">e4</div><div class="node main-line-ply" data-node="0-1">d5</div><div class="variation"><div class="node">e5</div></div></div>');
        assert(ChessAlertSites.read(automatic, document, chess).moves === 2, "Current Chess.com main-line moves are counted without variations");
        fixture.insertAdjacentHTML("beforeend", '<div class="game-over-modal-shell-container">Black Won</div>');
        game = ChessAlertSites.read(automatic, document, chess);
        assert(game.state === "ended" && game.ended, "Current Chess.com game-over modal is detected even with a running-clock class left behind");
        fixture.querySelector(".game-over-modal-shell-container").remove();
        for (const prefix of ["player", "clock"]) {
            const top = fixture.querySelector(`.board-layout-component .${prefix}-top`);
            const bottom = fixture.querySelector(`.board-layout-component .${prefix}-bottom`);
            top.classList.replace(`${prefix}-top`, `${prefix}-bottom`);
            bottom.classList.replace(`${prefix}-bottom`, `${prefix}-top`);
        }
        game = ChessAlertSites.read(automatic, document, chess);
        assert(game.key === automaticKey && game.seconds === 4.9, "Chess.com automatic selection follows board flips");
        fixture.querySelector("nav").innerHTML = '<div id="navigation-profile" hidden><a href="/member/Alice">Profile</a></div>';
        assert(ChessAlertSites.read(automatic, document, chess).seconds === 4.9, "Hidden legacy navigation wrapper is supported");
        fixture.querySelector("nav").innerHTML = '<a data-test-element="user-menu-profile" href="/member/Alice">Profile</a>';
        assert(ChessAlertSites.read(automatic, document, chess).seconds === 4.9, "Existing account profile link remains supported");
        fixture.querySelector("nav").innerHTML = '<div data-test-element="user-menu-profile"><span class="cc-user-username-component">Alice</span></div>';
        assert(ChessAlertSites.read(automatic, document, chess).seconds === 4.9, "Account menu with username component and no profile link");
        fixture.querySelector("nav").innerHTML = '<a id="navigation-profile" href="/member/viewer">Viewer</a>';
        assert(ChessAlertSites.read(automatic, document, chess).state === "identity", "Signed-in spectator does not select another player");
        assert(ChessAlertSites.read(settings, document, chess).seconds === 4.9, "Explicit username overrides account detection");
        fixture.querySelector("nav").innerHTML = '';
        assert(ChessAlertSites.read(automatic, document, chess).state === "identity", "No account does not default to bottom player");
        fixture.querySelector("nav").innerHTML = '<div data-interaction="profile"><a href="/member/alice">Profile</a></div>';
        assert(ChessAlertSites.read(automatic, document, chess).seconds === 4.9, "Account detected after navigation loads asynchronously");
        fixture.querySelector("nav a").href = 'https://other.example/member/alice';
        assert(ChessAlertSites.read(automatic, document, chess).state === "identity", "Foreign profile URLs are not account identity");
        fixture.innerHTML = '<div class="analysis"><div class="clock-bottom"><span class="clock-time">0:01</span></div></div>';
        assert(ChessAlertSites.read(settings, document, chess).state === "waiting", "Ignore standalone analysis clocks");
        result.textContent = `PASS ${checks} DOM checks`;
    } catch (error) { result.textContent = `FAIL ${error.stack}`; }
    if (location.protocol === "http:" && location.hostname === "127.0.0.1") {
        void fetch("/__result", { method: "POST", body: result.textContent });
    }
})();
