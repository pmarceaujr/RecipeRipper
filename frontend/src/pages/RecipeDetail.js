
import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

import { Link, useParams } from 'react-router-dom';
import api from "../api/axios";

const API_URL =
  process.env.REACT_APP_API_URL || 'http://localhost:5000';

function RecipeDetail() {
  const { id } = useParams();
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cook Mode and checklist progress
  const [isCookMode, setIsCookMode] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [checkedSteps, setCheckedSteps] = useState({});

  // Screen Wake Lock
  const [isAwake, setIsAwake] = useState(false);
  const wakeLockRef = useRef(null);

  // Fetch recipe
  useEffect(() => {
    const fetchRecipe = async () => {
      setLoading(true);
      setError('');
      setRecipe(null);

      try {
        const response = await api.get(
          `${API_URL}/api/recipe/${id}`
        );

        setRecipe(response.data);
      } catch (err) {
        setError('Failed to load recipe');
      } finally {
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [id]);

  // Print recipe
  const handlePrint = () => {
    window.print();
  };

  // Request screen wake lock
  const enableWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      setIsAwake(false);
      return;
    }

    // Avoid requesting multiple wake locks
    if (wakeLockRef.current) {
      return;
    }

    try {
      const wakeLock = await navigator.wakeLock.request('screen');

      wakeLockRef.current = wakeLock;
      setIsAwake(true);

      wakeLock.addEventListener('release', () => {
        if (wakeLockRef.current === wakeLock) {
          wakeLockRef.current = null;
        }

        setIsAwake(false);
      });

    } catch (err) {
      console.error('Unable to keep screen awake:', err);
      setIsAwake(false);
    }
  }, []);

  // Release screen wake lock
  const disableWakeLock = useCallback(async () => {
    const wakeLock = wakeLockRef.current;

    wakeLockRef.current = null;
    setIsAwake(false);

    if (wakeLock) {
      try {
        await wakeLock.release();
      } catch (err) {
        console.error('Unable to release screen wake lock:', err);
      }
    }
  }, []);

  // Toggle Cook Mode
  const toggleCookMode = async () => {
    if (isCookMode) {
      // Turn Cook Mode off
      setIsCookMode(false);

      // Clear checklist progress
      setCheckedIngredients({});
      setCheckedSteps({});

      await disableWakeLock();

    } else {
      // Turn Cook Mode on
      setIsCookMode(true);

      // Request screen to stay awake
      await enableWakeLock();
    }
  };

  // Toggle ingredient checkbox
  const toggleIngredient = (index) => {
    setCheckedIngredients(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  // Toggle direction step checkbox
  const toggleStep = (stepNumber) => {
    setCheckedSteps(prev => ({
      ...prev,
      [stepNumber]: !prev[stepNumber]
    }));
  };

  // Reacquire wake lock when returning to the page
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        isCookMode &&
        !wakeLockRef.current
      ) {
        enableWakeLock();
      }
    };

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );

    return () => {
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );
    };
  }, [isCookMode, enableWakeLock]);

  // Release wake lock when leaving the page
  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(console.error);
        wakeLockRef.current = null;
      }
    };
  }, []);

  // Loading and error states
  if (loading) return <p>Loading...</p>;
  if (error) return <p>{error}</p>;
  if (!recipe) return <p>Recipe not found</p>;

  const ingredients = recipe.ingredients || [];
  const directions = recipe.directions || [];
  const comments = recipe.comments || [];

  const formattedDate = recipe.created_at
    ? new Date(recipe.created_at).toLocaleString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })
    : '';

  return (
    <div
      className={`recipe-detail ${
        isCookMode ? 'cook-mode' : ''
      }`}
    >
      {/* Recipe Header */}
      <div className="recipe-detail-header">
        <h2>{recipe.title}</h2>

        <div className="recipe-detail-actions">

          {/* Cook Mode Button */}
          <strong>Cook Mode:</strong>
          <button
            type="button"
            onClick={toggleCookMode}
            title={
              isCookMode
                ? 'Turn Cook Mode off'
                : 'Start Cook Mode'
            }
            aria-pressed={isCookMode}
            className={`wake-lock-button ${
              isCookMode
                ? 'wake-lock-button-awake'
                : 'wake-lock-button-sleep'
            }`}
          >
            <span className="cook-mode-icon">
              {isCookMode ? '🍽️':'🌙' }
            </span>

            {isCookMode ? 'On' : 'Off'}
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            title="Print this recipe"
            className="print-button"
          >
            🖨️ Print
          </button>
        </div>
      </div>

      {/* Recipe Information */}
      <p className="detail-p">
        <strong>Course:</strong> {recipe.course}
        <span className="recipe-detail-spacer" />

        <strong>Primary Ingredient:</strong>{' '}
        {recipe.primary_ingredient}
        <span className="recipe-detail-spacer" />

        <strong>Cuisine:</strong> {recipe.cuisine}
      </p>

      <p className="detail-p">
        <strong>Prep Time:</strong> {recipe.prep_time} minutes
        <span className="recipe-detail-spacer" />

        <strong>Cook Time:</strong> {recipe.cook_time} minutes
        <span className="recipe-detail-spacer" />

        <strong>Total Time:</strong> {recipe.total_time} minutes
        <span className="recipe-detail-spacer" />

        <strong>Servings:</strong> {recipe.servings}
      </p>

      {/* Recipe Source */}
      {recipe.recipe_source && (
        <p className="detail-p">
          <strong>Source:</strong>{' '}

          {recipe.is_url === "1" ? (
            recipe.recipe_source
          ) : (
            <a
              href={recipe.recipe_source}
              target="_blank"
              rel="noopener noreferrer"
            >
              View URL
            </a>
          )}

          <span className="recipe-detail-spacer" />

          <strong>Imported On:</strong> {formattedDate}
        </p>
      )}

      {/* Ingredients */}
      <section className="recipe-section">
        <h3>Ingredients</h3>

        <ul className="recipe-ingredients">
          {ingredients.map((ing, idx) => {
            const isChecked = !!checkedIngredients[idx];

            return (
              <li
                key={idx}
                className={
                  isCookMode && isChecked
                    ? 'recipe-item-completed'
                    : ''
                }
              >
                {isCookMode && (
                  <input
                    type="checkbox"
                    className="cook-mode-checkbox"
                    checked={isChecked}
                    onChange={() => toggleIngredient(idx)}
                    aria-label={`Mark ingredient ${
                      ing.ingredient
                    } as ${
                      isChecked ? 'not completed' : 'completed'
                    }`}
                  />
                )}

                <span className="recipe-item-text">
                  {ing.quantity && `${ing.quantity} `}
                  {ing.unit && `${ing.unit} `}
                  {ing.ingredient}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Directions */}
      <section className="recipe-section directions-section">
        <h3>Directions</h3>

        <ol className="recipe-directions">
          {directions.map((dir, idx) => {
            const stepKey = dir.step_number ?? idx;
            const isChecked = !!checkedSteps[stepKey];

            return (
              <li
                key={stepKey}
                className={
                  isCookMode && isChecked
                    ? 'recipe-item-completed'
                    : ''
                }
              >
                {isCookMode && (
                  <input
                    type="checkbox"
                    className="cook-mode-checkbox"
                    checked={isChecked}
                    onChange={() => toggleStep(stepKey)}
                    aria-label={`Mark step ${
                      dir.step_number ?? idx + 1
                    } as ${
                      isChecked ? 'not completed' : 'completed'
                    }`}
                  />
                )}

                <span className="recipe-item-text">
                  {dir.instruction}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Comments */}
      <section className="recipe-section comments-section">
        <h3>Comments</h3>

        <ol>
          {comments.map(comment => (
            <li key={comment.id}>
              {comment.comments}
            </li>
          ))}
        </ol>
      </section>

      <hr />

      <Link to="/recipes">
        ← Back to Recipes
      </Link>
    </div>
  );
}

export default RecipeDetail;
