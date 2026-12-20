// 驾驶舱可视化基座能力模拟：全局参数 globalParams + 自定义事件 bus + 组件共享状态
// 与《驾驶舱可视化-全局参数以及自定义事件、组件状态库》保持一致的使用方式：
//   props.globalParams.setParam(key, value) / params / removeParam(key)
//   props.bus.on(event, cb) / emit(event, data) / off(event, cb)

export function createPlatform() {
  const params = {};
  const paramWatchers = new Map();
  const eventListeners = new Map();
  const pendingEvents = new Map();

  const globalParams = {
    params,
    setParam(key, value) {
      params[key] = value;
      (paramWatchers.get(key) || []).forEach((callback) => {
        try { callback(value); } catch (error) { console.error('[globalParams] watcher error:', error); }
      });
    },
    removeParam(key) {
      if (Object.prototype.hasOwnProperty.call(params, key)) {
        delete params[key];
        (paramWatchers.get(key) || []).forEach((callback) => {
          try { callback(undefined); } catch (error) { console.error('[globalParams] watcher error:', error); }
        });
      }
    },
    watch(key, callback, options = {}) {
      if (!paramWatchers.has(key)) paramWatchers.set(key, []);
      paramWatchers.get(key).push(callback);
      if (options.immediate) callback(params[key]);
      return () => {
        const list = paramWatchers.get(key) || [];
        paramWatchers.set(key, list.filter((item) => item !== callback));
      };
    }
  };

  const bus = {
    on(eventName, callback) {
      if (!eventListeners.has(eventName)) eventListeners.set(eventName, []);
      eventListeners.get(eventName).push(callback);
      // 支持先 emit 后 on：缓存最后一次事件并在订阅时回放
      if (pendingEvents.has(eventName)) {
        const cached = pendingEvents.get(eventName);
        pendingEvents.delete(eventName);
        try { callback(cached); } catch (error) { console.error('[bus] cached event error:', error); }
      }
      return () => bus.off(eventName, callback);
    },
    off(eventName, callback) {
      if (!callback) {
        eventListeners.delete(eventName);
        pendingEvents.delete(eventName);
        return;
      }
      const list = (eventListeners.get(eventName) || []).filter((item) => item !== callback);
      if (list.length) eventListeners.set(eventName, list);
      else eventListeners.delete(eventName);
    },
    emit(eventName, data) {
      const list = eventListeners.get(eventName);
      if (list && list.length) {
        list.forEach((callback) => {
          try { callback(data); } catch (error) { console.error('[bus] listener error:', error); }
        });
      } else {
        pendingEvents.set(eventName, data);
      }
    }
  };

  // 组件状态库（共享状态）的最小实现
  const sharedState = {};
  const componentStore = {
    get(key, fallback = undefined) {
      return Object.prototype.hasOwnProperty.call(sharedState, key) ? sharedState[key] : fallback;
    },
    set(key, value) {
      sharedState[key] = value;
    }
  };

  return { globalParams, bus, store: componentStore };
}
