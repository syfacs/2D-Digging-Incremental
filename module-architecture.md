When creating a module you must have a:
- Manager in src/Managers
- Config in src/Configs, e.g.: Configs/Player.js
- Data/Definitions in src/Data, e.g.: Configs/Item/index.js and defaults.ks

Example structure (allowed to change if required, not every structure have to be the exact same, but it is recommended to maintain consistency):
- Manager: Normalize your own architectural decision for manager and the rest of the managers must follow it.
- Config (base structure):
    ```js
    export const CONFIG = {
        max_items: 100,
    }
    ```
- Data (base structure):
    defaults.js
    ```js
    export const ITEM = {
        category: "weapon"
    }
    export const CATEGORY = {

    }
    ```
    
    index.js
    ```js
    import * as DEFAULTS from "./defaults.js"

    function reconcile(definitions, defaults) {
        // reconciler logic
    }

    // this example is an object, but it can be anything like array for example, its up to you.
    export const ITEMS = reconcile({
        item1: {category: "weapon"},
        item2: {},
        item3: {},
    }, DEFAULTS.ITEM)

    export const CATEGORIES = reconcile({
        weapon: {},
    }, DEFAULTS.CATEGORY);
    ```

This way, the game is organized and scalable.
You are allowed to improvise if required.