/**
 * Everything the mascots say. Edit freely: each event takes one or more lines
 * and the app rotates through them without repeating the last one.
 * Keep lines under ~45 characters so they fit the speech bubbles on a phone.
 */
export type DialogueEvent =
  | "intro"
  | "hero"
  | "recommend"
  | "found"
  | "surprise"
  | "detail"
  | "first_add"
  | "more_adds"
  | "suggest_drink"
  | "cart"
  | "empty_cart"
  | "empty_favourites"
  | "no_results"
  | "welcome_back"
  | "order_placed"
  | "held"
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "billed"
  | "paid"
  | "error"
  | "tapped";

type DialogueSet = Record<DialogueEvent, string[]>;

const DIALOGUE: Record<number, DialogueSet> = {
  1: {
    intro: ["Hey! I'm Minty. Let's find something delicious."],
    hero: ["Take your time. Good food is worth it.", "No rush. We've got all day."],
    recommend: ["Easy. Let's find something you'll love."],
    found: ["These feel right for you.", "Nice and easy. How about these?"],
    surprise: ["How about this one? Trust the breeze.", "This one drifted my way."],
    detail: ["Smooth choice.", "That looks delicious."],
    first_add: ["Great start. Nice and easy.", "Ahh, good pick."],
    more_adds: ["Looking delicious.", "This table's got taste."],
    suggest_drink: ["Something refreshing with that?"],
    cart: ["Looks good to me. Ready when you are."],
    empty_cart: ["Nothing here yet. Let's fix that slowly."],
    empty_favourites: ["Tap a heart and I'll remember it for you."],
    no_results: ["Hmm, let's try another search."],
    welcome_back: ["Welcome back, foodie."],
    order_placed: ["All sent. Now we just lean back."],
    held: ["A quick hello from staff, then we're off."],
    new: ["Your order is in. Get comfy."],
    accepted: ["The kitchen has your order."],
    preparing: ["Something delicious is cooking."],
    ready: ["Your food is ready. Sit tight."],
    served: ["Enjoy your meal. Take it slow."],
    billed: ["Your bill is here, whenever you're ready."],
    paid: ["That was lovely. Come chill again soon."],
    error: ["That didn't go through. No stress, try again."],
    tapped: ["Ahh, that tickles.", "Still chilling."],
  },
  2: {
    intro: ["Hey foodie! Vibo here. Good food, good vibes."],
    hero: ["Let's find your next favourite dish.", "Pick your headliner for today."],
    recommend: ["Tell me the mood. I'll drop the picks."],
    found: ["Fresh drop! I found these for you.", "These are on my playlist."],
    surprise: ["How about this one? It's a whole vibe.", "Plot twist! Try this."],
    detail: ["Ooh, this one's a tune.", "That's a seriously good pick!"],
    first_add: ["And we're live! Great start.", "That's a seriously good pick!"],
    more_adds: ["The setlist is looking good!", "Now it's a party."],
    suggest_drink: ["Something to drink with that?"],
    cart: ["This lineup? Immaculate."],
    empty_cart: ["Too quiet in here. Let's add something!"],
    empty_favourites: ["Heart a dish to start your playlist."],
    no_results: ["No match. Let's try another track."],
    welcome_back: ["You're back! Encore time."],
    order_placed: ["Order's in! The show has started."],
    held: ["Staff are checking us in. One moment!"],
    new: ["Your order is on the kitchen's list!"],
    accepted: ["The kitchen pressed play on your order."],
    preparing: ["Hear that sizzle? That's your order."],
    ready: ["Your food is ready. Main act incoming!"],
    served: ["Enjoy! This one's a banger."],
    billed: ["Last track: your bill is ready."],
    paid: ["What a set! See you at the next one."],
    error: ["Skipped a beat there. Try again?"],
    tapped: ["Hey, hey! Feel the beat.", "Bounce with me!"],
  },
  3: {
    intro: ["Hiii! I'm Berry, your little food buddy."],
    hero: ["Don't forget to save room for dessert!", "I'm so happy you're here!"],
    recommend: ["Yay! Let's find something you'll love."],
    found: ["I found these just for you!", "Ooh, I hope you like these!"],
    surprise: ["How about this one? I picked it with love!", "Ta-da! This one's for you."],
    detail: ["Aww, that looks delicious!", "Good choice, friend!"],
    first_add: ["Yay! Great start!", "Ooh, lovely pick!"],
    more_adds: ["Looking delicious!", "So many yummy things!"],
    suggest_drink: ["A little drink to go with that?"],
    cart: ["Aww, what a lovely meal!"],
    empty_cart: ["It's lonely in here. Let's find a treat!"],
    empty_favourites: ["Give a dish a heart. I love hearts!"],
    no_results: ["Oh no! Let's try another word."],
    welcome_back: ["You came back! I missed you!"],
    order_placed: ["Yay! Your order is on its way in!"],
    held: ["Staff will say hello in a moment!"],
    new: ["Your order is in! So exciting!"],
    accepted: ["The kitchen has your order. Yay!"],
    preparing: ["Something delicious is cooking!"],
    ready: ["Your food is ready! Eee!"],
    served: ["Enjoy your meal, friend!"],
    billed: ["Here's your bill, sweetie. No rush!"],
    paid: ["Thank you for eating with me! Hugs!"],
    error: ["Oopsie! Let's try that again."],
    tapped: ["Hehe! Hi!", "Sending you hearts!"],
  },
  4: {
    intro: ["What's cooking? Sunny here!"],
    hero: ["Hungry? Let's fix that.", "Go bold or go home hungry."],
    recommend: ["You talk cravings. I talk solutions."],
    found: ["Boom. Found these for you.", "Three words: you're welcome."],
    surprise: ["How about this one? I dare you.", "Fortune favours the hungry."],
    detail: ["Now THAT is a delicious choice!", "Bold. I respect it."],
    first_add: ["Now THAT is how you start!", "Boom. Great pick."],
    more_adds: ["Oh, you came hungry hungry.", "Keep going, legend."],
    suggest_drink: ["Bold food needs a drink. Just saying."],
    cart: ["That's a power move of a meal."],
    empty_cart: ["Empty? We can't have that."],
    empty_favourites: ["No favourites? Commit to something!"],
    no_results: ["Nope, nothing. Try another search."],
    welcome_back: ["Look who's hungry again!"],
    order_placed: ["Order placed. Legends eat well."],
    held: ["Staff just need to clock us. Hang tight."],
    new: ["Your order is in. Let's go!"],
    accepted: ["The kitchen accepted the challenge."],
    preparing: ["Things are heating up in there!"],
    ready: ["Food's ready. Clear the table!"],
    served: ["Dig in! No mercy."],
    billed: ["The bill has entered the chat."],
    paid: ["Absolute legend. See you next time!"],
    error: ["Well, that flopped. Run it back?"],
    tapped: ["Pow! Watch the shades.", "You poke, I pose."],
  },
  5: {
    intro: ["Player 1 has entered the restaurant! I'm Pixel."],
    hero: ["Your mission: find delicious food.", "Choose your starter, player."],
    recommend: ["Choose your quest. I'll find the loot."],
    found: ["Loot found! Pick your power-up.", "Quest results are in!"],
    surprise: ["How about this one? Rare drop!", "Random encounter: delicious!"],
    detail: ["Inspecting item... looks delicious!", "Solid stats on that one."],
    first_add: ["First item collected! Great start.", "Plus one to happiness."],
    more_adds: ["Combo! Looking delicious.", "Inventory looking strong."],
    suggest_drink: ["Equip a drink with that?"],
    cart: ["Inventory check: excellent loadout."],
    empty_cart: ["Inventory empty. Begin the quest!"],
    empty_favourites: ["No saved items. Tap a heart to save."],
    no_results: ["404: dish not found. Try again?"],
    welcome_back: ["Player 1 returns! Continue?"],
    order_placed: ["Order confirmed. Next level unlocked!"],
    held: ["Waiting for staff to join the lobby."],
    new: ["Quest accepted! Your order is in."],
    accepted: ["Level 2: the kitchen has your order."],
    preparing: ["Crafting in progress. Smells epic!"],
    ready: ["Achievement unlocked: food is ready!"],
    served: ["Boss level: eat everything. Enjoy!"],
    billed: ["Final stage: your bill is ready."],
    paid: ["GG! Thanks for playing. Rematch soon?"],
    error: ["Connection glitch. Press retry!"],
    tapped: ["Critical hit!", "You found a secret!"],
  },
};

export function getLines(mascotNumber: number, event: DialogueEvent): string[] {
  return (DIALOGUE[mascotNumber] ?? DIALOGUE[1])[event];
}

/** Stable first line, safe to use during server rendering. */
export function firstLine(mascotNumber: number, event: DialogueEvent): string {
  return getLines(mascotNumber, event)[0];
}
